import React, { useMemo, useState, useCallback } from "react";
import { Link, useParams } from "react-router-dom";
import { Plus } from "lucide-react";
import { useTimeTracking } from "@/hooks/useTimeTracking";
import { PageLayout } from "@/components/PageLayout";
import { Button } from "@/components/ui/button";
import { InitiativeTimeline, type InitiativeRowSummary } from "@/components/InitiativeTimeline";
import { useInitiativeProgress } from "@/hooks/useInitiativeProgress";
import { InitiativeDialog } from "@/components/InitiativeDialog";
import { InitiativeDetailDialog } from "@/components/InitiativeDetailDialog";
import { Initiative } from "@/contexts/TimeTrackingContext";

const ProjectPlanning: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { projects, initiatives, loading } = useTimeTracking();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingInitiative, setEditingInitiative] = useState<Initiative | null>(null);
  // By id, so the panel shows the initiative's latest saved state after an edit.
  const [detailId, setDetailId] = useState<string | null>(null);
  const detailInitiative = initiatives.find((i) => i.id === detailId) ?? null;

  const project = projects.find((p) => p.id === id);
  const { rows } = useInitiativeProgress(undefined, id);
  const summaries = useMemo(
    () =>
      Object.fromEntries(
        rows.map((row) => [
          row.initiative.id,
          { doneCount: row.doneCount, totalCount: row.totalCount, msTotal: row.msTotal },
        ])
      ) as Record<string, InitiativeRowSummary>,
    [rows]
  );

  const projectInitiatives = useMemo(
    () => initiatives.filter((initiative) => initiative.projectId === id),
    [initiatives, id]
  );

  const handleOpenAdd = useCallback(() => {
    setEditingInitiative(null);
    setSheetOpen(true);
  }, []);

  const handleSelect = useCallback((initiative: Initiative) => {
    setDetailId(initiative.id);
  }, []);

  const handleEdit = useCallback((initiative: Initiative) => {
    setDetailId(null);
    setEditingInitiative(initiative);
    setSheetOpen(true);
  }, []);

  const pageActions = useMemo(
    () => (
      <Button onClick={handleOpenAdd} size="sm">
        <Plus className="w-4 h-4 sm:mr-1" />
        <span className="sr-only sm:not-sr-only">New Initiative</span>
      </Button>
    ),
    [handleOpenAdd]
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary" />
      </div>
    );
  }

  if (!project) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-4">
        <p className="text-muted-foreground">Project not found.</p>
        <Button variant="outline" asChild>
          <Link to="/projectlist">Back to Projects</Link>
        </Button>
      </div>
    );
  }

  return (
    <PageLayout title={project.name} actions={pageActions}>
      <div className="max-w-6xl mx-auto px-4 py-4 md:p-6 print:p-4">
        <InitiativeTimeline initiatives={projectInitiatives} onSelect={handleSelect} summaries={summaries} />
      </div>

      <InitiativeDetailDialog
        initiative={detailInitiative}
        open={detailInitiative !== null}
        onOpenChange={(open) => {
          if (!open) setDetailId(null);
        }}
        onEdit={handleEdit}
      />

      <InitiativeDialog
        open={sheetOpen}
        onOpenChange={(open) => {
          setSheetOpen(open);
          if (!open) setEditingInitiative(null);
        }}
        mode={editingInitiative ? "edit" : "add"}
        projectId={project.id}
        initiative={editingInitiative ?? undefined}
      />
    </PageLayout>
  );
};

export default ProjectPlanning;
