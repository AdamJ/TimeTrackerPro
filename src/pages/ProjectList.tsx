import React, { useState, useMemo, useCallback } from "react";
import { Link } from "react-router-dom";
import { Project } from "@/contexts/TimeTrackingContext";
import { useTimeTracking } from "@/hooks/useTimeTracking";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Edit,
  Briefcase,
  Trash2,
  RotateCcw,
  Plus,
  Archive,
  ChevronDown,
  ChevronRight,
  Trash2Icon,
  CalendarRange,
} from "lucide-react";
import { PageLayout } from "@/components/PageLayout";
import { toast } from "@/hooks/use-toast";
import { Item, ItemContent, ItemTitle, ItemDescription, ItemActions, ItemMedia } from "@/components/ui/item";
import { ProjectDialog } from "@/components/ProjectDialog";

const ProjectContent: React.FC = () => {
  const {
    projects,
    deleteProject,
    resetProjectsToDefaults,
    archiveProject,
    restoreProject,
    forceSyncToDatabase,
  } = useTimeTracking();
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [showResetDialog, setShowResetDialog] = useState(false);
  const [showArchived, setShowArchived] = useState(false);

  const activeProjects = projects.filter((project) => !project.archived);
  const archivedProjects = projects.filter((project) => project.archived);

  const handleArchiveProject = async (projectId: string) => {
    const archivedName = projects.find(
      (project) => project.id === projectId,
    )?.name;
    archiveProject(projectId);
    await forceSyncToDatabase();
    toast({
      title: "Project archived",
      description: archivedName
        ? `"${archivedName}" has been archived.`
        : undefined,
    });
  };

  const handleRestoreProject = async (projectId: string) => {
    const restoredName = projects.find(
      (project) => project.id === projectId,
    )?.name;
    restoreProject(projectId);
    await forceSyncToDatabase();
    toast({
      title: "Project restored",
      description: restoredName
        ? `"${restoredName}" has been restored.`
        : undefined,
    });
  };

  const handleOpenAdd = useCallback(() => {
    setEditingProject(null);
    setSheetOpen(true);
  }, []);

  const handleEdit = (project: Project) => {
    setEditingProject(project);
    setSheetOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTargetId) return;
    deleteProject(deleteTargetId);
    await forceSyncToDatabase();
    setDeleteTargetId(null);
  };

  const handleResetConfirm = () => {
    resetProjectsToDefaults();
    setShowResetDialog(false);
  };

  const openResetDialog = useCallback(() => setShowResetDialog(true), []);
  const pageTitle = useMemo(() => <>Projects</>, []);
  const pageBadge = useMemo(
    () => <Badge variant="outline">{activeProjects.length}</Badge>,
    [activeProjects.length]
  );
  const pageActions = useMemo(
    () => (
      <div className="flex space-x-2">
        <Button onClick={openResetDialog} size="sm" variant="outline">
          <RotateCcw className="w-4 h-4 sm:mr-1" />
          <span className="sr-only sm:not-sr-only">Reset to Defaults</span>
        </Button>
        <Button onClick={handleOpenAdd} size="sm">
          <Plus className="w-4 h-4 sm:mr-1" />
          <span className="sr-only sm:not-sr-only">Add Project</span>
        </Button>
      </div>
    ),
    [openResetDialog, handleOpenAdd]
  );

  return (
    <PageLayout
      title={pageTitle}
      badge={pageBadge}
      actions={pageActions}
    >
      <div className="max-w-6xl mx-auto px-4 py-4 md:p-6 print:p-4">
        {/* Projects List */}
        <div className="space-y-6">
          {activeProjects.length === 0 ? (
            <Card>
              <CardContent className="text-center py-8">
                <Briefcase className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">
                  No projects yet. Add your first project to get started!
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="flex w-full flex-col gap-4">
                {activeProjects.map((project) => (
                <Item
                  key={project.id}
                  variant="outline"
                  className="shadow-none duration-100 hover:shadow-md transition-shadow"
                  >
                    <ItemMedia>
                      <div
                        className="w-4 h-4 rounded-full"
                        style={{ backgroundColor: project.color }}
                      />
                    </ItemMedia>
                    <ItemContent>
                      <ItemTitle>
                        {project.name}
                        <div className="hidden sm:flex flex-wrap gap-1 ml-2">
                        {project.id.startsWith("default-") && (
                          <Badge variant="outline" color="indigo">
                            Default
                          </Badge>
                        )}
                        {project.isBillable !== false ? (
                          <Badge variant="outline" color="green">
                            Billable
                          </Badge>
                        ) : (
                          <Badge variant="outline" color="gray">
                            Non-billable
                          </Badge>
                          )}
                          </div>
                      </ItemTitle>
                      <ItemDescription>
                        <span className="block">
                          <Label>Client:</Label> {project.client}
                        </span>
                        {project.hourlyRate && (
                        <span className="block">
                          <Label>Rate:</Label> ${project.hourlyRate}/hour
                        </span>
                        )}
                      </ItemDescription>
                    </ItemContent>
                    <ItemActions>
                      <Button
                        variant="outline"
                        aria-label={`${project.name} initiatives`}
                        asChild
                      >
                        <Link to={`/initiatives?project=${encodeURIComponent(project.id)}&view=timeline`}>
                          <CalendarRange className="w-4 h-4 mr-1" aria-hidden="true" />
                          <span className="sr-only sm:not-sr-only">Initiatives</span>
                        </Link>
                      </Button>
                      <Button
                        variant="outline"
                        aria-label="Edit project"
                        onClick={() => handleEdit(project)}
                      >
                        <Edit className="w-4 h-4 mr-1" />
                        <span className="sr-only sm:not-sr-only">Edit</span>
                      </Button>
                      <Button
                        variant="outline"
                        aria-label="Archive project"
                        onClick={() => handleArchiveProject(project.id)}
                      >
                        <Archive className="w-4 h-4 mr-1" />
                        <span className="sr-only sm:not-sr-only">Archive</span>
                      </Button>
                      <Button
                        variant="outline"
                        aria-label="Delete project"
                        onClick={() => setDeleteTargetId(project.id)}
                        className="text-destructive hover:text-secondary bg-transparent hover:bg-destructive"
                      >
                        <Trash2 className="w-4 h-4 mr-1" />
                        <span className="sr-only sm:not-sr-only">Delete</span>
                      </Button>
                    </ItemActions>
                  </Item>
              ))}
            </div>
          )}

          {/* Archived Projects (collapsed by default) */}
          {archivedProjects.length > 0 && (
            <div className="space-y-4">
              <Button
                variant="ghost"
                onClick={() => setShowArchived((prev) => !prev)}
                className="px-0 hover:bg-transparent"
              >
                {showArchived ? (
                  <ChevronDown className="w-4 h-4 mr-2" />
                ) : (
                  <ChevronRight className="w-4 h-4 mr-2" />
                )}
                Archived ({archivedProjects.length})
              </Button>
              {showArchived && (
                <div className="grid gap-4">
                  {archivedProjects.map((project) => (
                  <div key={project.id} className="flex w-full flex-col gap-4">
                    <Item
                      variant="outline"
                      className="bg-muted"
                      >
                        <ItemMedia>
                          <div
                            className="w-4 h-4 rounded-full opacity-70"
                            style={{ backgroundColor: project.color }}
                          />
                        </ItemMedia>
                        <ItemContent className="opacity-70">
                          <ItemTitle>{project.name}</ItemTitle>
                          <ItemDescription>
                            <span className="block">
                              <Label>Client:</Label> {project.client}
                            </span>
                          </ItemDescription>
                        </ItemContent>
                        <ItemActions>
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label="Restore project"
                            onClick={() => handleRestoreProject(project.id)}
                          >
                            <RotateCcw className="w-3 h-3 sm:mr-2" />
                            <span className="sr-only sm:not-sr-only">Restore</span>
                          </Button>
                        </ItemActions>
                    </Item>
                  </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <AlertDialog
        open={deleteTargetId !== null}
        onOpenChange={(open) => !open && setDeleteTargetId(null)}
      >
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogMedia className="bg-destructive/10 text-destructive">
              <Trash2Icon />
            </AlertDialogMedia>
            <AlertDialogTitle>Delete this project?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel variant="outline">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              variant="destructive"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={showResetDialog} onOpenChange={setShowResetDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reset projects to defaults?</AlertDialogTitle>
            <AlertDialogDescription>
              This will remove any custom projects you've added. This action
              cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleResetConfirm}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Reset
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <ProjectDialog
        open={sheetOpen}
        onOpenChange={(open) => {
          setSheetOpen(open);
          if (!open) setEditingProject(null);
        }}
        mode={editingProject ? "edit" : "add"}
        project={editingProject ?? undefined}
      />
    </PageLayout>
  );
};

const ProjectList: React.FC = () => {
  return <ProjectContent />;
};

export default ProjectList;
