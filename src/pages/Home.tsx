import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ChevronRight, LayoutGrid, ClipboardList, UserPlus } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import AppHeader, { Brand } from "@/components/AppHeader";
import QuickAdmitDialog from "@/components/QuickAdmitDialog";

const steps = [
  { title: "Point a camera at the monitor", text: "A camera or uploaded frame shows the bedside monitor. No new wiring to the device." },
  { title: "Values are read and charted", text: "Heart rate, SpO₂, blood pressure, respiratory rate and EtCO₂ are extracted and stored with a time stamp." },
  { title: "The team is alerted", text: "A value outside its reference range is marked on screen and can be emailed to the care team." },
];

const capabilities = [
  { title: "Patient charts", text: "Latest readings, trends, lowest and highest values, and a CSV export of the log." },
  { title: "Multi-patient view", text: "Watch several beds on one screen." },
  { title: "SBAR handover", text: "An AI-drafted summary that a doctor can check and edit." },
  { title: "Prescriptions", text: "Medication records per patient, with HL7 FHIR export." },
  { title: "Team communication", text: "Patient-level chat, and links to start a video consult." },
  { title: "Staff and doctor views", text: "Ward staff run the camera; doctors follow the readings remotely." },
];

const workspaceRow = "flex w-full items-center gap-4 px-5 py-4 text-left hover:bg-muted";

const WorkspaceRowContent = ({ icon: Icon, title, text }: { icon: typeof LayoutGrid; title: string; text: string }) => (
  <>
    <Icon className="h-5 w-5 shrink-0 text-primary" />
    <span className="min-w-0 flex-1">
      <span className="block text-sm font-semibold">{title}</span>
      <span className="block text-sm text-muted-foreground">{text}</span>
    </span>
    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
  </>
);

const Home = () => {
  const { isAuthenticated, user } = useAuth();

  if (isAuthenticated) {
    return (
      <div className="min-h-screen bg-background">
        <AppHeader />
        <main className="mx-auto max-w-2xl px-4 py-10">
          <h1 className="text-xl font-semibold">{user?.name}</h1>
          <p className="text-sm text-muted-foreground">Choose where to work.</p>
          <Card className="mt-5 divide-y overflow-hidden">
            <Link to="/patients" className={workspaceRow}>
              <WorkspaceRowContent icon={ClipboardList} title="ICU census" text="Units, beds and patient charts" />
            </Link>
            <Link to="/multicamera" className={workspaceRow}>
              <WorkspaceRowContent icon={LayoutGrid} title="Multi-view monitoring" text="Several bedside cameras on one screen" />
            </Link>
            <QuickAdmitDialog
              trigger={
                <button type="button" className={workspaceRow}>
                  <WorkspaceRowContent icon={UserPlus} title="Quick admit" text="Admit a patient and start monitoring" />
                </button>
              }
            />
          </Card>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 md:px-6">
          <Brand />
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost" size="sm">
              <Link to="/login">Sign in</Link>
            </Button>
            <Button asChild size="sm">
              <Link to="/register">Register</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="border-b bg-card">
          <div className="mx-auto max-w-5xl px-4 py-14 md:px-6 md:py-20">
            <h1 className="max-w-2xl text-3xl font-semibold leading-tight md:text-4xl">
              ICU vital signs, read from the bedside monitor
            </h1>
            <p className="mt-4 max-w-2xl text-base text-muted-foreground">
              e-Vilochan reads the numbers on a patient monitor through a camera, charts them over time and
              marks values outside their reference range for the care team.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button asChild>
                <Link to="/login">Sign in</Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/register">Register a hospital</Link>
              </Button>
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-5xl px-4 py-10 md:px-6">
          <h2 className="text-base font-semibold">How it works</h2>
          <ol className="mt-4 grid gap-4 md:grid-cols-3">
            {steps.map((step, index) => (
              <li key={step.title} className="rounded-lg border bg-card p-4">
                <span className="text-xs font-semibold text-primary">Step {index + 1}</span>
                <h3 className="mt-1 text-sm font-semibold">{step.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{step.text}</p>
              </li>
            ))}
          </ol>

          <h2 className="mt-10 text-base font-semibold">In the system</h2>
          <dl className="mt-4 grid gap-x-8 gap-y-4 border-t pt-4 sm:grid-cols-2 lg:grid-cols-3">
            {capabilities.map((item) => (
              <div key={item.title}>
                <dt className="text-sm font-semibold">{item.title}</dt>
                <dd className="mt-0.5 text-sm text-muted-foreground">{item.text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </main>

      <footer className="border-t bg-card">
        <p className="mx-auto max-w-5xl px-4 py-5 text-xs text-muted-foreground md:px-6">
          For use by authorised clinical staff. Readings are taken from camera images and can be wrong: they
          support, and do not replace, the bedside monitor and clinical judgement.
        </p>
      </footer>
    </div>
  );
};

export default Home;
