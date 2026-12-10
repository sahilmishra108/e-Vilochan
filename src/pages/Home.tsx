import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Activity, ArrowRight, ShieldCheck, Zap, LogIn, LogOut, LayoutDashboard, Stethoscope, Play, Cpu, Lock, MessageSquare, CheckCircle2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import QuickAdmitDialog from "@/components/QuickAdmitDialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const Home = () => {
  const { isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-slate-50 font-sans selection:bg-primary/20 pb-0 relative">
      {/* Refined Navigation */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-white border-b border-slate-200">
        <div className="container mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3 cursor-pointer" onClick={() => navigate('/')}>
            <img src="/eye logo.png" alt="e-Vilochan Logo" className="w-8 h-8 object-contain" />
            <div className="leading-tight">
              <span className="block font-semibold text-lg tracking-tight text-slate-900">e-Vilochan</span>
              <span className="block text-[11px] font-medium text-slate-500">ICU Tele-Monitoring</span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {isAuthenticated ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="relative h-10 w-10 rounded-md bg-slate-100 hover:bg-slate-200 transition-colors">
                    <Stethoscope className="h-5 w-5 text-slate-700" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-56 mt-2 bg-white border border-slate-200 shadow-sm rounded-lg p-1" align="end">
                  <DropdownMenuLabel className="text-xs font-semibold text-slate-500 uppercase tracking-wider px-2 py-1.5">Clinical Access</DropdownMenuLabel>

                  <Link to="/multicamera">
                    <DropdownMenuItem className="cursor-pointer rounded-md px-2 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus:bg-slate-50">
                      <LayoutDashboard className="w-4 h-4 mr-2" /> Multi-View
                    </DropdownMenuItem>
                  </Link>

                  <QuickAdmitDialog trigger={
                    <div role="menuitem" className="flex select-none items-center rounded-md px-2 py-2 text-sm font-medium text-slate-700 outline-none cursor-pointer hover:bg-slate-50 focus:bg-slate-50">
                      <Zap className="w-4 h-4 mr-2" /> Quick Admit
                    </div>
                  } />

                  <Link to="/patients">
                    <DropdownMenuItem className="cursor-pointer rounded-md px-2 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus:bg-slate-50">
                      <Activity className="w-4 h-4 mr-2" /> Patient Records
                    </DropdownMenuItem>
                  </Link>

                  <DropdownMenuSeparator className="bg-slate-100 my-1" />
                  <DropdownMenuItem
                    className="cursor-pointer rounded-md px-2 py-2 text-sm font-medium text-rose-600 hover:bg-rose-50 focus:bg-rose-50"
                    onClick={() => {
                      logout();
                      navigate('/');
                    }}
                  >
                    <LogOut className="w-4 h-4 mr-2" /> Sign Out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button
                onClick={() => navigate('/login')}
                variant="ghost"
                className="font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 text-sm"
              >
                Sign In
              </Button>
            )}
            {!isAuthenticated && (
              <Button
                onClick={() => navigate('/register')}
                className="bg-primary hover:bg-primary/90 text-primary-foreground rounded-md px-5 h-10 text-sm font-medium shadow-none"
              >
                Get Started
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="pt-28 relative">
        <div className="container mx-auto px-6">
          {/* Minimalist Hero */}
          <div className="max-w-4xl mx-auto text-center mb-16">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-primary/5 border border-primary/15 text-primary text-xs font-semibold uppercase tracking-wider mb-6">
              <Activity className="w-3.5 h-3.5" />
              Clinical Decision Support System
            </div>

            <h1 className="text-4xl md:text-5xl font-semibold text-slate-900 tracking-tight mb-6 leading-tight">
              Contactless ICU <span className="text-primary">Patient Monitoring</span>
            </h1>

            <p className="text-lg text-slate-600 max-w-2xl mx-auto leading-relaxed mb-10">
              Vital signs read automatically from bedside monitors, with trend charts, SBAR handover
              summaries and threshold alerts for the care team.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              {!isAuthenticated ? (
                <Button
                  onClick={() => navigate('/login')}
                  className="h-11 px-6 rounded-md bg-primary hover:bg-primary/90 text-primary-foreground text-base font-medium"
                >
                  Launch Platform <ArrowRight className="w-5 h-5 ml-2" />
                </Button>
              ) : (
                <Button
                  onClick={() => navigate('/patients')}
                  className="h-11 px-6 rounded-md bg-primary hover:bg-primary/90 text-primary-foreground text-base font-medium"
                >
                  Access Records <ArrowRight className="w-5 h-5 ml-2" />
                </Button>
              )}
            </div>
          </div>

          {/* Expanded Feature Grid */}
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-6xl mx-auto mb-20">
            {/* Card 1: Vitals */}
            <div className="bg-white p-6 rounded-lg border border-slate-200 hover:border-primary/30 transition-colors">
              <div className="w-10 h-10 bg-primary/5 rounded-md flex items-center justify-center text-primary mb-4 border border-primary/10">
                <Activity className="w-5 h-5" />
              </div>
              <h3 className="text-base font-semibold text-slate-900 mb-2">Contactless Vitals</h3>
              <p className="text-slate-600 leading-relaxed text-sm">
                Real-time extraction of Heart Rate, SpO2, and Respiratory Rate using medical-grade computer vision algorithms.
              </p>
            </div>

            {/* Card 2: SBAR */}
            <div className="bg-white p-6 rounded-lg border border-slate-200 hover:border-primary/30 transition-colors">
              <div className="w-10 h-10 bg-primary/5 rounded-md flex items-center justify-center text-primary mb-4 border border-primary/10">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h3 className="text-base font-semibold text-slate-900 mb-2">Secure SBAR</h3>
              <p className="text-slate-600 leading-relaxed text-sm">
                Automated, role-based SBAR reports generated from 48-hour patient history data for efficient handoffs.
              </p>
            </div>

            {/* Card 3: Alerts */}
            <div className="bg-white p-6 rounded-lg border border-slate-200 hover:border-primary/30 transition-colors">
              <div className="w-10 h-10 bg-primary/5 rounded-md flex items-center justify-center text-primary mb-4 border border-primary/10">
                <Zap className="w-5 h-5" />
              </div>
              <h3 className="text-base font-semibold text-slate-900 mb-2">Instant Alerts</h3>
              <p className="text-slate-600 leading-relaxed text-sm">
                Immediate anomaly detection with multi-channel notifications (Push, Email) to the assigned response team.
              </p>
            </div>

            {/* Card 4: AI Core */}
            <div className="bg-white p-6 rounded-lg border border-slate-200 hover:border-primary/30 transition-colors">
              <div className="w-10 h-10 bg-primary/5 rounded-md flex items-center justify-center text-primary mb-4 border border-primary/10">
                <Cpu className="w-5 h-5" />
              </div>
              <h3 className="text-base font-semibold text-slate-900 mb-2">Llama & Qwen Core</h3>
              <p className="text-slate-600 leading-relaxed text-sm">
                Powered by state-of-the-art Large Language Models for context-aware medical reasoning and visual analysis.
              </p>
            </div>

            {/* Card 5: Security */}
            <div className="bg-white p-6 rounded-lg border border-slate-200 hover:border-primary/30 transition-colors">
              <div className="w-10 h-10 bg-primary/5 rounded-md flex items-center justify-center text-primary mb-4 border border-primary/10">
                <Lock className="w-5 h-5" />
              </div>
              <h3 className="text-base font-semibold text-slate-900 mb-2">Enterprise Security</h3>
              <p className="text-slate-600 leading-relaxed text-sm">
                End-to-end encryption for all patient data streams with role-based access control and audit logging.
              </p>
            </div>

            {/* Card 6: ICU Chat */}
            <div className="bg-white p-6 rounded-lg border border-slate-200 hover:border-primary/30 transition-colors">
              <div className="w-10 h-10 bg-primary/5 rounded-md flex items-center justify-center text-primary mb-4 border border-primary/10">
                <MessageSquare className="w-5 h-5" />
              </div>
              <h3 className="text-base font-semibold text-slate-900 mb-2">ICU Collaboration Chat</h3>
              <p className="text-slate-600 leading-relaxed text-sm">
                Secure, real-time communication channels for multidisciplinary teams to coordinate critical patient care instantly.
              </p>
            </div>
          </div>
        </div>
      </main>

      <footer className="bg-white border-t border-slate-200 py-8">
        <div className="container mx-auto px-6 flex flex-col md:flex-row items-center justify-between gap-3 text-sm text-slate-500">
          <div className="flex items-center gap-2">
            <img src="/eye logo.png" alt="" className="w-5 h-5 object-contain" />
            <span className="font-medium text-slate-700">e-Vilochan</span>
            <span>· ICU Tele-Monitoring</span>
          </div>
          <p>For use by authorised clinical staff. Readings support, and do not replace, clinical judgement.</p>
        </div>
      </footer>
    </div>
  );
};

export default Home;
