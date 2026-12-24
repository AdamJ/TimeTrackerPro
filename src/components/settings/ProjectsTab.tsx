import React, { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Archive, Globe, Mail, MapPin, Pencil, Plus, RotateCcw, Target, Trash2 } from "lucide-react";
import { ClientDialog } from "@/components/ClientDialog";
import { SettingsConfirm } from "@/components/settings/SettingsConfirm";
import { SettingsMenu, type SettingsMenuItem } from "@/components/settings/SettingsMenu";
import { Button } from "@/components/ui/button";
import type { Client, Project } from "@/contexts/TimeTrackingContext";
import { toast } from "@/hooks/use-toast";
import { useTimeTracking } from "@/hooks/useTimeTracking";
import { type ClientGroup, getSafeUrl, groupProjectsByClient, plural } from "@/utils/settingsUtils";

interface ProjectsTabProps {
  onAddProject: (client?: string) => void;
  onEditProject: (project: Project) => void;
}

const NOT_SAVED = "Your account didn’t accept the change. Check your connection and try again.";

const joinPresent = (parts: (string | undefined)[]): string => parts.filter(Boolean).join(", ");

/** A short dashed trail in the project's color. */
const ProjectTrail: React.FC<{ color: string }> = ({ color }) => (
  <svg data-slot="project-trail" aria-hidden="true" viewBox="0 0 34 20" fill="none" stroke={color}>
    <path d="M2 15C9 15 9 6 17 6S25 13 32 11" />
    <circle cx="17" cy="6" r="4" />
  </svg>
);

/** Projects listed under their client, with both archives at the end. */
export const ProjectsTab: React.FC<ProjectsTabProps> = ({ onAddProject, onEditProject }) => {
  const {
    projects,
    clients,
    initiatives,
    loading,
    archiveProject,
    restoreProject,
    deleteProject,
    archiveClient,
    restoreClient,
    persistClients,
    forceSyncToDatabase,
  } = useTimeTracking();
  const [clientForm, setClientForm] = useState<{ open: boolean; client?: Client }>({ open: false });
  const [deleting, setDeleting] = useState<Project | null>(null);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const addClientRef = useRef<HTMLButtonElement>(null);

  const groups = groupProjectsByClient(projects, clients);
  const archivedProjects = projects.filter((project) => project.archived);
  const archivedClients = clients.filter(
    (client) => client.archived && !groups.some((group) => group.name === client.name)
  );
  const archived = joinPresent([
    archivedClients.length ? plural(archivedClients.length, "client") : undefined,
    archivedProjects.length ? plural(archivedProjects.length, "project") : undefined,
  ]);
  const initiativesOf = (project: Project) =>
    initiatives.filter((initiative) => initiative.projectId === project.id).length;

  // Archiving, restoring, and deleting take the pressed button away. The focus
  // moves to a button that is always there.
  const keepFocus = () => addClientRef.current?.focus();

  const handleArchiveProject = async (project: Project) => {
    archiveProject(project.id);
    keepFocus();
    await forceSyncToDatabase();
    toast({ title: "Project archived", description: `"${project.name}" is under Archived.` });
  };

  const handleRestoreProject = async (project: Project) => {
    restoreProject(project.id);
    keepFocus();
    await forceSyncToDatabase();
    toast({ title: "Project restored", description: `"${project.name}" is back under ${project.client}.` });
  };

  const handleArchiveClient = async (client: Client) => {
    const error = archiveClient(client.id);
    if (error) {
      toast({ title: "Client not archived", description: error, variant: "destructive" });
      return;
    }
    keepFocus();
    if (!(await persistClients())) {
      restoreClient(client.id);
      toast({ title: "Client not archived", description: NOT_SAVED, variant: "destructive" });
      return;
    }
    toast({ title: "Client archived", description: `"${client.name}" is under Archived.` });
  };

  const handleRestoreClient = async (client: Client) => {
    restoreClient(client.id);
    keepFocus();
    if (!(await persistClients())) {
      archiveClient(client.id);
      toast({ title: "Client not restored", description: NOT_SAVED, variant: "destructive" });
      return;
    }
    toast({ title: "Client restored", description: `"${client.name}" is back in the list.` });
  };

  const getClientItems = ({ name, client, projects: active }: ClientGroup): SettingsMenuItem[] => {
    const addProject: SettingsMenuItem = { label: "Add project", icon: Plus, run: () => onAddProject(name) };
    if (!client) return [addProject];
    if (client.archived) {
      return [{ label: "Restore client", icon: RotateCcw, run: () => handleRestoreClient(client) }];
    }
    const address = joinPresent([
      client.addressStreet,
      client.addressCity,
      client.addressState,
      client.addressZip,
      client.addressCountry,
    ]);
    const website = getSafeUrl(client.contactWebsite);
    return [
      { label: "Edit client", icon: Pencil, run: () => setClientForm({ open: true, client }) },
      addProject,
      ...(client.contactEmail
        ? [
          {
            label: `Email ${client.contactName || client.name}`,
            icon: Mail,
            href: `mailto:${encodeURIComponent(client.contactEmail).replace("%40", "@")}`,
          },
        ]
        : []),
      ...(website ? [{ label: "Open website", icon: Globe, href: website }] : []),
      ...(address
        ? [
          {
            label: "Show on a map",
            icon: MapPin,
            href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`,
          },
        ]
        : []),
      {
        label: "Archive client",
        icon: Archive,
        run: () => handleArchiveClient(client),
        blocked:
          active.length > 0
            ? `Archive its ${active.length === 1 ? "project" : `${active.length} projects`} first`
            : undefined,
      },
    ];
  };

  const deletingInitiatives = deleting ? initiativesOf(deleting) : 0;

  return (
    <div data-slot="task-sheet">
      {groups.length === 0 && !loading && (
        <div data-slot="settings-empty">
          <p>No projects yet. Tasks get their client and hourly rate from their project.</p>
          <Button variant="outline" className="h-11 border" onClick={() => onAddProject()}>
            <Plus aria-hidden="true" />
            Add project
          </Button>
        </div>
      )}
      {groups.map((group) => (
        <section key={group.client?.id ?? group.name} data-slot="client-group" aria-label={group.name}>
          <div data-slot="client-band">
            <h2>{group.name}</h2>
            <p>
              {group.client?.contactName}
              <span data-part="place">
                {group.client?.contactName && group.client.addressCity && ", "}
                {joinPresent([group.client?.addressCity, group.client?.addressCity && group.client.addressState])}
              </span>
            </p>
            {group.projects.length === 0 && <span data-part="none">No projects</span>}
            <SettingsMenu name={group.name} items={getClientItems(group)} />
          </div>
          {group.projects.length > 0 && (
            <ul>
              {group.projects.map((project) => {
                const count = initiativesOf(project);
                const initiativesPath = `/initiatives?project=${encodeURIComponent(project.id)}`;
                return (
                  <li key={project.id} data-slot="settings-row">
                    <ProjectTrail color={project.color} />
                    <h3 data-slot="settings-row-name">
                      <button type="button" onClick={() => onEditProject(project)}>
                        <span className="sr-only">Edit </span>
                        {project.name}
                      </button>
                    </h3>
                    {count > 0 && (
                      <Link to={initiativesPath} data-slot="project-initiatives">
                        <Target aria-hidden="true" />
                        {plural(count, "initiative")}
                        <span className="sr-only"> for {project.name}</span>
                      </Link>
                    )}
                    <p data-slot="project-rate" data-billable={project.isBillable !== false || undefined}>
                      {project.isBillable === false
                        ? "Not billable"
                        : project.hourlyRate
                          ? `$${project.hourlyRate}/hr`
                          : "No rate"}
                    </p>
                    <Pencil data-slot="settings-row-edit" aria-hidden="true" />
                    <SettingsMenu
                      name={project.name}
                      items={[
                        { label: "Edit project", icon: Pencil, run: () => onEditProject(project) },
                        { label: "Archive project", icon: Archive, run: () => handleArchiveProject(project) },
                        {
                          label: "Delete project",
                          icon: Trash2,
                          destructive: true,
                          run: () => {
                            setDeleting(project);
                            setIsDeleteOpen(true);
                          },
                        },
                      ]}
                    />
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ))}
      <div data-slot="settings-foot">
        <button ref={addClientRef} type="button" data-part="add" onClick={() => setClientForm({ open: true })}>
          <Plus aria-hidden="true" />
          Add client
        </button>
        {archived && (
          <button
            type="button"
            aria-expanded={showArchived}
            aria-controls="settings-archived"
            onClick={() => setShowArchived(!showArchived)}
          >
            <Archive aria-hidden="true" />
            Archived: {archived}
          </button>
        )}
      </div>
      {archived && (
        <ul id="settings-archived" aria-label="Archived" hidden={!showArchived}>
          {archivedClients.map((client) => (
            <li key={client.id} data-slot="settings-row">
              <p data-slot="settings-row-name">
                {client.name} <span data-part="kind">Client</span>
              </p>
              <Button variant="outline" className="h-11 border" onClick={() => handleRestoreClient(client)}>
                <RotateCcw aria-hidden="true" />
                Restore<span className="sr-only"> {client.name}</span>
              </Button>
            </li>
          ))}
          {archivedProjects.map((project) => (
            <li key={project.id} data-slot="settings-row">
              <ProjectTrail color={project.color} />
              <p data-slot="settings-row-name">
                {project.name} <span data-part="kind">{project.client}</span>
              </p>
              <Button variant="outline" className="h-11 border" onClick={() => handleRestoreProject(project)}>
                <RotateCcw aria-hidden="true" />
                Restore<span className="sr-only"> {project.name}</span>
              </Button>
            </li>
          ))}
        </ul>
      )}

      <ClientDialog
        open={clientForm.open}
        onOpenChange={(open) => setClientForm((form) => ({ ...form, open }))}
        mode={clientForm.client ? "edit" : "add"}
        client={clientForm.client}
      />
      <SettingsConfirm
        open={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        title={`Delete ${deleting?.name}?`}
        description={`${
          deletingInitiatives > 0
            ? `Its ${deletingInitiatives === 1 ? "initiative is" : `${deletingInitiatives} initiatives are`} deleted too. `
            : ""
        }Time you tracked on it stays in your Archive, without the hourly rate. This can’t be undone.`}
        action="Delete project"
        onConfirm={() => {
          if (!deleting) return;
          deleteProject(deleting.id);
          void forceSyncToDatabase();
        }}
        fallbackRef={addClientRef}
      />
    </div>
  );
};
