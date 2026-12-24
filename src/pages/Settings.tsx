import React, { useCallback, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Plus } from "lucide-react";
import { CategoryDialog } from "@/components/CategoryDialog";
import { PageLayout } from "@/components/PageLayout";
import { PageTab, PageTabsList } from "@/components/PageTabs";
import { ProjectDialog } from "@/components/ProjectDialog";
import { CategoriesTab } from "@/components/settings/CategoriesTab";
import { DataTab } from "@/components/settings/DataTab";
import { PreferencesTab } from "@/components/settings/PreferencesTab";
import { ProjectsTab } from "@/components/settings/ProjectsTab";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import type { TaskCategory } from "@/config/categories";
import type { Project } from "@/contexts/TimeTrackingContext";
import { useIsMobile } from "@/hooks/use-mobile";

const TABS = [
  { value: "projects", label: "Projects" },
  { value: "categories", label: "Categories" },
  { value: "preferences", label: "Preferences" },
  { value: "data", label: "Your data" },
] as const;

/**
 * Everything you set up once. The tab is in the URL (?tab=), so the old
 * Projects, Clients, and Categories addresses can redirect here.
 */
const Settings: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const isMobile = useIsMobile();
  const tab = TABS.find(({ value }) => value === searchParams.get("tab"))?.value ?? "projects";
  const [projectForm, setProjectForm] = useState<{ open: boolean; project?: Project; client?: string }>({
    open: false,
  });
  const [categoryForm, setCategoryForm] = useState<{ open: boolean; category?: TaskCategory }>({ open: false });

  const addProject = useCallback((client?: string) => setProjectForm({ open: true, client }), []);
  const addCategory = useCallback(() => setCategoryForm({ open: true }), []);

  // Beside the tabs, or beside the title on a phone, where the tabs take the full width.
  const addButton = useMemo(() => {
    if (tab !== "projects" && tab !== "categories") return null;
    const [add, noun] = tab === "projects" ? [() => addProject(), "project"] : [addCategory, "category"];
    return (
      <Button className="h-11" onClick={add}>
        <Plus aria-hidden="true" />
        <span>
          Add <span data-part="noun">{noun}</span>
        </span>
      </Button>
    );
  }, [tab, addProject, addCategory]);

  return (
    <PageLayout title="Settings" actions={isMobile ? addButton : null}>
      <Tabs
        value={tab}
        onValueChange={(value) => setSearchParams({ tab: value }, { replace: true })}
        data-slot="settings-page"
        className="mx-auto max-w-7xl px-4 pt-2 pb-6 md:px-6"
      >
        <div data-slot="page-bar">
          <PageTabsList aria-label="Settings">
            {TABS.map(({ value, label }) => (
              <PageTab key={value} value={value}>
                {label}
              </PageTab>
            ))}
          </PageTabsList>
          {!isMobile && addButton}
        </div>
        <TabsContent value="projects" className="mt-0 rounded-[20px]">
          <ProjectsTab onAddProject={addProject} onEditProject={(project) => setProjectForm({ open: true, project })} />
        </TabsContent>
        <TabsContent value="categories" className="mt-0 rounded-[20px]">
          <CategoriesTab
            onAddCategory={addCategory}
            onEditCategory={(category) => setCategoryForm({ open: true, category })}
          />
        </TabsContent>
        <TabsContent value="preferences" className="mt-0 rounded-[20px]">
          <PreferencesTab />
        </TabsContent>
        <TabsContent value="data" className="mt-0 rounded-[20px]">
          <DataTab />
        </TabsContent>
      </Tabs>

      <ProjectDialog
        open={projectForm.open}
        onOpenChange={(open) => setProjectForm((form) => ({ ...form, open }))}
        mode={projectForm.project ? "edit" : "add"}
        project={projectForm.project}
        defaultClient={projectForm.client}
      />
      <CategoryDialog
        open={categoryForm.open}
        onOpenChange={(open) => setCategoryForm((form) => ({ ...form, open }))}
        mode={categoryForm.category ? "edit" : "add"}
        category={categoryForm.category}
      />
    </PageLayout>
  );
};

export default Settings;
