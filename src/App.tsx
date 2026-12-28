import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { LoadFailed } from "@/components/LoadFailed";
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
import { FocusTimerNotifier } from "@/components/FocusTimerNotifier";
import { TimerLiveRegion } from "@/components/TimerLiveRegion";
import { MobileNav } from "@/components/MobileNav";
import { AppSidebar } from "@/components/AppSidebar";
import { CommandPalette } from "@/components/CommandPalette";
import { KeyboardShortcutsDialog } from "@/components/KeyboardShortcutsDialog";
import {
  SidebarInset,
  SidebarProvider,
} from "@/components/ui/sidebar";
import { toast } from "@/hooks/use-toast";

// Lazy load pages for code splitting
const Index = lazy(() => import("./pages/Index"));
const Archive = lazy(() => import("./pages/Archive"));
const Settings = lazy(() => import("./pages/Settings"));
const NotFound = lazy(() => import("./pages/NotFound"));
const Report = lazy(() => import("./pages/Report"));
const TaskList = lazy(() => import("./pages/TaskList"));
const Initiatives = lazy(() => import("./pages/Initiatives"));

// Loading fallback component
const PageLoader = () => (
  <div role="status" className="min-h-screen flex items-center justify-center">
    <span className="sr-only">Loading</span>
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
  const { title, actions, badge, description } = usePageTitle();
  const { forceSyncToDatabase, loading, loadFailed } = useTimeTracking();
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [showShortcutsHelp, setShowShortcutsHelp] = useState(false);

  const openCommandPalette = useCallback(() => setShowCommandPalette(true), []);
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
      style={{ "--sidebar-width": "15.5rem", "--sidebar-width-icon": "4.5rem" } as React.CSSProperties}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-background focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-foreground focus:shadow-md focus:outline-none focus:ring-2 focus:ring-ring"
      >
        Skip to content
      </a>
      <AppSidebar onOpenSearch={openCommandPalette} />
      {/* min-w-0 lets wide tables scroll inside the page. Without it they widen the page and push the More tab off the screen. */}
      <SidebarInset className="min-w-0">
        <header className="flex h-auto! min-h-14 shrink-0 flex-wrap items-center gap-x-3 gap-y-1 px-4 pt-3 pb-1 md:px-6 md:pt-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h1 data-slot="page-title">{title}</h1>
              {badge}
            </div>
            {description && <p data-slot="page-description">{description}</p>}
          </div>
          <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-2">
            {actions}
          </div>
        </header>
        {/* SidebarInset is the page's <main>. */}
        <div id="main-content" tabIndex={-1}>
          {/* Until the data is here, a page would show an empty day that can be started over the real one. */}
          {loading ? (
            <PageLoader />
          ) : loadFailed ? (
            <LoadFailed />
          ) : (
            // Only the pages are lazy. Around the whole shell, the memoized MobileNav missed the
            // day when it loaded in the same render as a page that was still being fetched.
            <Suspense fallback={<PageLoader />}>
              <Routes>
                <Route path="/" element={<Index />} />
                <Route path="/tasks" element={<TaskList />} />
                <Route path="/initiatives" element={<Initiatives />} />
                <Route path="/projectlist" element={<Navigate to="/settings?tab=projects" replace />} />
                <Route path="/projects/:id/planning" element={<PlanningRedirect />} />
                <Route path="/categories" element={<Navigate to="/settings?tab=categories" replace />} />
                <Route path="/clients" element={<Navigate to="/settings?tab=projects" replace />} />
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
            </Suspense>
          )}
        </div>
      </SidebarInset>
      <MobileNav onOpenSearch={openCommandPalette} />
      <CommandPalette
        open={showCommandPalette}
        onOpenChange={setShowCommandPalette}
        onSave={handleSave}
        onOpenShortcutsHelp={openShortcutsHelp}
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
              <AppShell />
            </BrowserRouter>
            <InstallPrompt />
            <PwaUpdatePrompt />
            <BackgroundTimerNotifier />
            <FocusTimerNotifier />
            <TimerLiveRegion />
          </TooltipProvider>
        </PageTitleProvider>
      </TimeTrackingProvider>
    </AuthProvider>
  </OfflineProvider>
);

export default App;
