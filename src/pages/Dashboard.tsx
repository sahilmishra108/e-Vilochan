import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import Dashboard from "@/components/Dashboard";
import CameraFeed from "@/components/CameraFeed";
import DoctorRealTimeVitals from "@/components/DoctorRealTimeVitals";
import AppHeader from "@/components/AppHeader";

import { Activity, AlertCircle, Camera, ChevronLeft, ClipboardList, FileEdit, Loader2, MessageSquare, Pill, RotateCw, Save, X } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { useEffect, useState } from "react";
import { PrescriptionView } from "@/components/PrescriptionSheet";
import ChatSheet, { ChatView } from "@/components/ChatSheet";
import ConnectWithPatient from "@/components/ConnectWithPatient";
import { Skeleton } from "@/components/ui/skeleton";
import ReactMarkdown from 'react-markdown';
import { useAuth } from "@/contexts/AuthContext";
import { connectSocket } from "@/lib/socket";
import { useToast } from "@/components/ui/use-toast";
import { API_BASE_URL } from '@/config';
import { bedLabel, formatDate, patientCode } from "@/lib/vitals";

const Fact = ({ label, value }: { label: string; value: React.ReactNode }) => (
  <div className="flex items-baseline gap-1.5">
    <dt className="text-muted-foreground">{label}</dt>
    <dd className="font-medium">{value}</dd>
  </div>
);

const tabClass =
  "shrink-0 gap-2 rounded-none border-b-2 border-transparent bg-transparent px-3 pb-2.5 pt-2 text-sm font-medium text-muted-foreground shadow-none hover:text-foreground data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none";

const DashboardPage = () => {
  const [searchParams] = useSearchParams();
  const [currentTab, setCurrentTab] = useState("dashboard");
  const [notFound, setNotFound] = useState(false);
  const { authFetch } = useAuth();
  const patientId = searchParams.get("patientId");

  const [patient, setPatient] = useState<any>(null);
  const [loadingSBAR, setLoadingSBAR] = useState(false);
  const [sbarData, setSbarData] = useState<string | null>(null);
  const { user, token, logout } = useAuth();
  const { toast } = useToast();
  const [isEditingSBAR, setIsEditingSBAR] = useState(false);
  const [sbarContent, setSbarContent] = useState("");

  useEffect(() => {
    const tab = searchParams.get("tab");
    if (tab && ["dashboard", "camera", "video", "lab"].includes(tab)) {
      setCurrentTab(tab);
    }
  }, [searchParams]);

  useEffect(() => {
    if (patientId) {
      fetchPatientDetails();
    }
  }, [patientId]);

  useEffect(() => {
    if (!user) return;

    // Global Socket for Notifications
    const socket = connectSocket(token, logout);

    // Join my hospital/ICU rooms to hear messages
    socket.on('connect', () => {
      if (user.icu_id) {
        socket.emit('join-icu', user.icu_id);
      } else {
        socket.emit('join-hospital', user.hospital_id);
      }
    });

    // Listen for new messages
    socket.on('receive-message', (message: any) => {
      // Don't toast if I sent it
      if (message.sender_id === user.doctor_id) return;

      toast({
        title: `New message from ${message.sender_name}`,
        description: message.message_type === 'audio' ? 'Voice message' : (message.message_type === 'image' ? 'Image' : message.content),
        duration: 5000,
        action: (
          <Button variant="outline" size="sm" onClick={() => setCurrentTab("chat")}>
            View
          </Button>
        ),
      });
    });

    // Listen for live monitoring notifications
    socket.on('monitoring-notify', (data: any) => {
      if (user.role === 'staff') return;

      toast({
        title: "Live monitoring started",
        description: `${data.staff_name} has started real-time analysis for Patient #${data.patient_id?.toString().padStart(4, '0') || 'Unknown'}`,
        duration: 8000,
        action: data.patient_id ? (
          <Button
            variant="default"
            size="sm"
            onClick={() => {
              const url = new URL(window.location.href);
              url.searchParams.set('patientId', data.patient_id);
              url.searchParams.set('tab', 'camera');
              window.history.pushState({}, '', url);
              window.location.reload();
            }}
          >
            View live readings
          </Button>
        ) : undefined,
      });
    });

    return () => {
      socket.disconnect();
    };
  }, [user, token, toast]);

  const fetchPatientDetails = async () => {
    try {
      const response = await authFetch(`${API_BASE_URL}/api/patients/${patientId}`);
      if (response.ok) {
        const data = await response.json();
        setPatient(data);
      }
      setNotFound(!response.ok);
    } catch (error) {
      console.error("Failed to fetch patient details", error);
    }
  };

  const handleGenerateSBAR = async (regenerate = false) => {
    if (!patientId) return;
    setLoadingSBAR(true);
    if (regenerate) setSbarData(null);

    try {
      const url = `${API_BASE_URL}/api/patients/${patientId}/sbar${regenerate ? '?regenerate=true' : ''}`;
      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${token || localStorage.getItem('token')}`
        }
      });
      const data = await response.json();
      if (data.summary) {
        setSbarData(data.summary);
        setSbarContent(data.summary);
        if (data.isStored) {
          toast({ title: "Saved summary loaded" });
        }
      }
    } catch (error) {
      console.error("Failed to generate SBAR", error);
      toast({ title: "Error", description: "Failed to generate summary.", variant: "destructive" });
    } finally {
      setLoadingSBAR(false);
    }
  };

  const handleSaveSBAR = async () => {
    if (!patientId || !sbarContent) return;
    try {
      const response = await fetch(`${API_BASE_URL}/api/patients/${patientId}/sbar`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token || localStorage.getItem('token')}`
        },
        body: JSON.stringify({ summary: sbarContent })
      });

      if (response.ok) {
        setSbarData(sbarContent);
        setIsEditingSBAR(false);
        toast({ title: "SBAR summary saved" });
      } else {
        throw new Error('Failed to save');
      }
    } catch (error) {
      console.error("Failed to save SBAR", error);
      toast({ title: "Save failed", description: "Your changes were not saved.", variant: "destructive" });
    }
  };

  const isClinician = user?.role === 'doctor' || user?.role === 'admin';

  const tabs = [
    { id: 'dashboard', label: 'Overview', icon: Activity },
    { id: 'camera', label: isClinician ? 'Live readings' : 'Live camera', icon: Camera },
    { id: 'sbar', label: 'SBAR summary', icon: ClipboardList },
    { id: 'prescription', label: 'Prescriptions', icon: Pill },
    { id: 'chat', label: 'Team chat', icon: MessageSquare },
  ];

  if (!patientId || notFound) {
    return (
      <div className="min-h-screen bg-background">
        <AppHeader />
        <main className="mx-auto max-w-md px-4 py-24 text-center">
          <h1 className="text-lg font-semibold">{notFound ? 'Patient not found' : 'No patient selected'}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {notFound
              ? 'This record does not exist or belongs to another hospital.'
              : 'Open a patient from the ICU census to see their readings.'}
          </p>
          <Button asChild className="mt-6">
            <Link to="/patients">Go to ICU census</Link>
          </Button>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AppHeader />

      <Tabs value={currentTab} onValueChange={setCurrentTab} className="flex flex-1 flex-col">
        {/* Patient identity banner: stays with every tab so the record in view is never in doubt */}
        <div className="border-b bg-card">
          <div className="mx-auto w-full max-w-7xl px-4 pt-3 md:px-6">
            <Link to="/patients" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
              <ChevronLeft className="h-3.5 w-3.5" /> ICU census
            </Link>

            <div className="mt-1 flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1 basis-96">
                <h1 className="text-xl font-semibold">{patient?.patient_name ?? 'Loading patient…'}</h1>
                {patient && (
                  <dl className="mt-1 flex flex-wrap gap-x-5 gap-y-1 text-sm">
                    <Fact label="ID" value={patientCode(patient.patient_id)} />
                    <Fact label="Age / sex" value={`${patient.age} y · ${patient.gender}`} />
                    <Fact label="Bed" value={bedLabel(patient.bed_number)} />
                    <Fact label="Unit" value={patient.icu_name ?? '—'} />
                    <Fact label="Admitted" value={formatDate(patient.admission_date)} />
                    <Fact label="Diagnosis" value={patient.diagnosis} />
                  </dl>
                )}
              </div>
              {patient && (
                <div className="flex items-center gap-2">
                  <ConnectWithPatient />
                  <ChatSheet
                    patientContext={{
                      id: patient.patient_id,
                      name: patient.patient_name,
                      age: patient.age,
                      diagnosis: patient.diagnosis,
                      icuId: patient.icu_id
                    }}
                    customButton={
                      <Button variant="outline" size="sm">
                        <MessageSquare className="mr-2 h-4 w-4" /> Message
                      </Button>
                    }
                  />
                </div>
              )}
            </div>

            <TabsList className="mt-2 flex h-auto w-full justify-start gap-1 overflow-x-auto rounded-none bg-transparent p-0">
              {tabs.map((tab) => (
                <TabsTrigger key={tab.id} value={tab.id} className={tabClass}>
                  <tab.icon className="h-4 w-4" />
                  {tab.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>
        </div>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 md:px-6">
          <TabsContent value="dashboard" className="m-0">
            <Dashboard patientId={patientId} />
          </TabsContent>

          <TabsContent value="camera" className="m-0">
            {user?.role === 'staff' ? (
              <CameraFeed patientId={patientId} />
            ) : (
              <DoctorRealTimeVitals patientId={patientId} patientData={patient} />
            )}
          </TabsContent>

          <TabsContent value="sbar" className="m-0">
            <Card className="mx-auto max-w-4xl">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
                <div>
                  <h2 className="text-base font-semibold">SBAR handover summary</h2>
                  <p className="text-xs text-muted-foreground">Situation, background, assessment, recommendation</p>
                </div>
                {sbarData && !loadingSBAR && !isEditingSBAR && user?.role === 'doctor' && (
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => handleGenerateSBAR(true)}>
                      <RotateCw className="mr-2 h-3.5 w-3.5" /> Regenerate
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => setIsEditingSBAR(true)}>
                      <FileEdit className="mr-2 h-3.5 w-3.5" /> Edit
                    </Button>
                  </div>
                )}
              </div>

              <div className="p-5">
                <p className="mb-5 flex items-start gap-2 rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-sm text-warning">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  AI-generated draft. It can be wrong: check it against the chart before making any clinical decision.
                </p>

                {loadingSBAR ? (
                  <div className="space-y-3" aria-busy="true">
                    <p className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Loader2 className="h-4 w-4 animate-spin" /> Preparing summary…
                    </p>
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-5/6" />
                    <Skeleton className="h-20 w-full" />
                  </div>
                ) : !sbarData ? (
                  <div className="py-10 text-center">
                    <p className="mx-auto max-w-md text-sm text-muted-foreground">
                      Summarise this patient's recorded readings and history for shift handover.
                    </p>
                    <Button onClick={() => handleGenerateSBAR(false)} className="mt-4">
                      Generate summary
                    </Button>
                  </div>
                ) : isEditingSBAR ? (
                  <div className="space-y-3">
                    <Textarea
                      value={sbarContent}
                      onChange={(e) => setSbarContent(e.target.value)}
                      className="min-h-[420px] text-sm leading-relaxed"
                      aria-label="SBAR summary text"
                    />
                    <div className="flex justify-end gap-2">
                      <Button variant="outline" onClick={() => { setIsEditingSBAR(false); setSbarContent(sbarData || ""); }}>
                        <X className="mr-2 h-4 w-4" /> Cancel
                      </Button>
                      <Button onClick={handleSaveSBAR}>
                        <Save className="mr-2 h-4 w-4" /> Save changes
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="prose prose-sm prose-slate max-w-none">
                    <ReactMarkdown>{sbarData}</ReactMarkdown>
                  </div>
                )}
              </div>
            </Card>
          </TabsContent>

          <TabsContent value="prescription" className="m-0">
            {patient && (
              <PrescriptionView
                patientId={patientId || ""}
                patientName={patient.patient_name}
                hospitalName={patient.hospital_name || "e-Vilochan Hospital"}
              />
            )}
          </TabsContent>

          <TabsContent value="chat" className="m-0">
            {patient && (
              <div className="h-[calc(100vh-18rem)] min-h-[480px]">
                <ChatView
                  patientContext={{
                    id: patient.patient_id,
                    name: patient.patient_name,
                    age: patient.age,
                    diagnosis: patient.diagnosis,
                    icuId: patient.icu_id
                  }}
                />
              </div>
            )}
          </TabsContent>
        </main>
      </Tabs>
    </div>
  );
};

export default DashboardPage;
