import React, { createContext, useContext, useState } from 'react';

interface User {
    doctor_id: number;
    name: string;
    email: string;
    hospital_id: number;
    role?: 'admin' | 'doctor' | 'staff';
    icu_id?: number;
}

interface AuthContextType {
    user: User | null;
    token: string | null;
    login: (token: string, user: User) => void;
    logout: () => void;
    isAuthenticated: boolean;
    authFetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    // Restore the session synchronously so ProtectedRoute does not bounce a
    // signed-in user to /login on page reload before an effect could run.
    const [token, setToken] = useState<string | null>(() =>
        localStorage.getItem('user') ? localStorage.getItem('token') : null
    );
    const [user, setUser] = useState<User | null>(() => {
        const savedUser = localStorage.getItem('user');
        if (!savedUser || !localStorage.getItem('token')) return null;
        try {
            return JSON.parse(savedUser) as User;
        } catch {
            return null;
        }
    });

    const login = (token: string, user: User) => {
        setToken(token);
        setUser(user);
        localStorage.setItem('token', token);
        localStorage.setItem('user', JSON.stringify(user));
    };

    const logout = () => {
        setToken(null);
        setUser(null);
        localStorage.removeItem('token');
        localStorage.removeItem('user');
    };

    const authFetch = async (input: RequestInfo | URL, init?: RequestInit) => {
        const headers = {
            ...init?.headers,
            'Authorization': `Bearer ${token || localStorage.getItem('token')}`,
        };
        return fetch(input, { ...init, headers });
    };

    return (
        <AuthContext.Provider value={{ user, token, login, logout, isAuthenticated: !!token, authFetch }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};
