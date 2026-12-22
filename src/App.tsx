import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { PlanningRedirect } from "@/components/PlanningRedirect";
import { AuthProvider } from "@/contexts/AuthContext";
import { OfflineProvider } from "@/contexts/OfflineContext";
import { TimeTrackingProvider } from "@/contexts/TimeTrackingContext";
import { PageTitleProvider } from "@/contexts/PageTitleContext";
import { usePageTitle } from "@/hooks/usePageTitle";
import { useAuth } from "@/hooks/useAuth";
import { useTimeTracking } from "@/hooks/useTimeTracking";
import { useElectronMenuActions } from "@/hooks/useElectronMenuActions";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import { Suspense, lazy, useCallback, useState } from "react";
import { InstallPrompt } from "@/components/InstallPrompt";
import { PwaUpdatePrompt } from "@/components/PwaUpdatePrompt";
import { BackgroundTimerNotifier } from "@/components/BackgroundTimerNotifier";
import { TimerLiveRegion } from "@/components/TimerLiveRegion";
import { MobileNav } from "@/components/MobileNav";
import { AppSidebar } from "@/components/AppSidebar";
import { CommandPalette } from "@/components/CommandPalette";
import { KeyboardShortcutsDialog } from "@/components/KeyboardShortcutsDialog";
import { Button } from "@/components/ui/button";
import { Keyboard, Search } from "lucide-react";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { Separator } from "./components/ui/separator";
import { toast } from "@/hooks/use-toast";

// Lazy load pages for code splitting
const Index = lazy(() => import("./pages/Index"));
const Archive = lazy(() => import("./pages/Archive"));
const ProjectList = lazy(() => import("./pages/ProjectList"));
const Settings = lazy(() => import("./pages/Settings"));
const NotFound = lazy(() => import("./pages/NotFound"));
const Categories = lazy(() => import("./pages/Categories"));
const Clients = lazy(() => import("./pages/Clients"));
const Report = lazy(() => import("./pages/Report"));
const TaskList = lazy(() => import("./pages/TaskList"));
const Initiatives = lazy(() => import("./pages/Initiatives"));

// Loading fallback component
const PageLoader = () => (
  <div className="min-h-screen flex items-center justify-center">
    <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary"></div>
  </div>
)

// Redirects unauthenticated users to home
const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { isAuthenticated, loading } = useAuth();
  if (loading) return <PageLoader />;
  if (!isAuthenticated) return <Navigate to="/" replace />;
  return <>{children}</>;
};

const AppShell = () => {
  const { title, actions, badge } = usePageTitle();
  const { forceSyncToDatabase } = useTimeTracking();
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [showShortcutsHelp, setShowShortcutsHelp] = useState(false);

  const openCommandPalette = () => setShowCommandPalette(true);
  const openShortcutsHelp = () => setShowShortcutsHelp(true);

  const handleSave = useCallback(async () => {
    const success = await forceSyncToDatabase();
    if (success) {
      toast({
        title: "Saved",
        description: "Your changes have been saved.",
      });
    } else {
      toast({
        variant: "destructive",
        title: "Save failed",
        description: "Your changes could not be saved. Please try again.",
      });
    }
  }, [forceSyncToDatabase]);

  useElectronMenuActions({
    onSave: handleSave,
    onOpenCommandPalette: openCommandPalette,
    onOpenShortcutsHelp: openShortcutsHelp,
  });
  useKeyboardShortcuts({
    onSave: handleSave,
    onOpenCommandPalette: openCommandPalette,
    onOpenShortcutsHelp: openShortcutsHelp,
  });

  return (
    <SidebarProvider
      style={{ "--sidebar-width": "19rem" } as React.CSSProperties}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-background focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-foreground focus:shadow-md focus:outline-none focus:ring-2 focus:ring-ring"
      >
        Skip to content
      </a>
      <AppSidebar />
      <SidebarInset>
        <header className="flex min-h-12 shrink-0 flex-wrap items-center gap-x-2 gap-y-1 px-4 py-1">
          <SidebarTrigger className="-ml-1" />
          <Separator
            orientation="vertical"
            className="mx-2 hidden data-[orientation=vertical]:h-4 md:block"
          />
          <h1 className="min-w-0 text-base font-medium">{title}</h1>
          {badge}
          <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-2">
            <Button
              variant="ghost"
              size="icon"
              className="hidden size-7 md:inline-flex"
              onClick={openCommandPalette}
              aria-label="Command palette"
              title="Command palette (Cmd/Ctrl+K)"
              >
              <Search className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="hidden size-7 md:inline-flex"
              onClick={openShortcutsHelp}
              aria-label="Keyboard shortcuts"
              title="Keyboard shortcuts (?)"
              >
              <Keyboard className="size-4" />
            </Button>
            <Separator
              orientation="vertical"
              className="mx-2 hidden data-[orientation=vertical]:h-4 md:block"
            />
            {actions}
          </div>
        </header>
        <main id="main-content" tabIndex={-1}>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/tasks" element={<TaskList />} />
            <Route path="/initiatives" element={<Initiatives />} />
            <Route path="/projectlist" element={<ProjectList />} />
            <Route path="/projects/:id/planning" element={<PlanningRedirect />} />
            <Route path="/categories" element={<Categories />} />
            <Route path="/clients" element={<Clients />} />
            <Route path="/archive" element={<Archive />} />
            <Route path="/settings" element={<Settings />} />
            <Route
              path="/report"
              element={
                <ProtectedRoute>
                  <Report />
                </ProtectedRoute>
              }
            />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </main>
      </SidebarInset>
      <CommandPalette
        open={showCommandPalette}
        onOpenChange={setShowCommandPalette}
        onSave={handleSave}
      />
      <KeyboardShortcutsDialog open={showShortcutsHelp} onOpenChange={setShowShortcutsHelp} />
    </SidebarProvider>
  );
};

const App = () => (
  <OfflineProvider>
    <AuthProvider>
      <TimeTrackingProvider>
        <PageTitleProvider>
          <TooltipProvider>
            <Toaster />
            <Sonner />
            <BrowserRouter>
              <Suspense fallback={<PageLoader />}>
                <AppShell />
                <MobileNav />
              </Suspense>
            </BrowserRouter>
            <InstallPrompt />
            <PwaUpdatePrompt />
            <BackgroundTimerNotifier />
            <TimerLiveRegion />
          </TooltipProvider>
        </PageTitleProvider>
      </TimeTrackingProvider>
    </AuthProvider>
  </OfflineProvider>
);

export default App;
