import React, { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { FormDialog } from "@/components/FormDialog";
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
} from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { ResponsiveSelect } from "@/components/ui/responsive-select";
import { Project } from "@/contexts/TimeTrackingContext";
import { useTimeTracking } from "@/hooks/useTimeTracking";
import { toast } from "@/hooks/use-toast";
import { isNameTaken } from "@/utils/settingsUtils";
import { useAuth } from "@/hooks/useAuth";
import { getReportProfile, saveProjectReportContext } from "@/lib/reportProfile";
import {
  REPORT_CONTEXTS,
  DEFAULT_REPORT_CONTEXT,
  ReportContextId,
  isReportContextId,
  getReportContextHelp,
} from "@/utils/reportUtils";

interface ProjectDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "add" | "edit";
  project?: Project;
  /** The client a new project starts with. */
  defaultClient?: string;
}

const projectFormSchema = z.object({
  name: z.string().trim().min(1, "Project name is required"),
  client: z.string().trim().min(1, "Client name is required"),
  hourlyRate: z
    .string()
    .trim()
    .refine((val) => !val || !isNaN(parseFloat(val)), {
      message: "Enter a valid number",
    })
    .refine((val) => !val || parseFloat(val) >= 0, {
      message: "Hourly rate cannot be negative",
    }),
  color: z.string().min(1, "Color is required"),
  isBillable: z.boolean(),
  reportContext: z.string(),
});

const NAME_TAKEN_MESSAGE = "Another project already has this name";

type ProjectFormValues = z.infer<typeof projectFormSchema>;

const defaultFormValues: ProjectFormValues = {
  name: "",
  client: "",
  hourlyRate: "",
  color: "#3B82F6",
  isBillable: true,
  reportContext: DEFAULT_REPORT_CONTEXT,
};

export const ProjectDialog: React.FC<ProjectDialogProps> = ({
  open,
  onOpenChange,
  mode,
  project,
  defaultClient = "",
}) => {
  const {
    projects,
    clients,
    addClient,
    persistClient,
    addProject,
    updateProject,
    forceSyncToDatabase,
  } = useTimeTracking();
  const { isAuthenticated, user } = useAuth();

  const [isSaving, setIsSaving] = React.useState(false);
  const [isAddingClient, setIsAddingClient] = React.useState(false);
  const [newClientName, setNewClientName] = React.useState("");

  const form = useForm<ProjectFormValues>({
    resolver: zodResolver(projectFormSchema),
    mode: "onBlur",
    defaultValues: defaultFormValues,
  });

  const activeClients = clients.filter((c) => !c.archived);
  const clientValue = form.watch("client");
  const reportContextValue = form.watch("reportContext");

  useEffect(() => {
    if (!open) return;
    if (mode === "edit" && project) {
      form.reset({
        name: project.name,
        client: project.client,
        hourlyRate: project.hourlyRate?.toString() ?? "",
        color: project.color || "#3B82F6",
        isBillable: project.isBillable !== false,
        reportContext: getReportProfile(user).projectContexts[project.id] ?? DEFAULT_REPORT_CONTEXT,
      });
    } else {
      form.reset({ ...defaultFormValues, client: defaultClient });
    }
    setIsAddingClient(false);
    setNewClientName("");
    setIsSaving(false);
    // user is read once on open; its metadata changing mid-edit must not reset the form
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mode, project, defaultClient, form]);

  const handleAddClientInline = async () => {
    const trimmed = newClientName.trim();
    if (!trimmed) return;
    const created = addClient({ name: trimmed });
    if (created) await persistClient(created);
    form.setValue("client", trimmed, { shouldValidate: true, shouldDirty: true });
    setNewClientName("");
    setIsAddingClient(false);
  };

  const onSubmit = async (values: ProjectFormValues) => {
    // Tasks find their project by name, so two can't share one.
    if (values.name !== project?.name && isNameTaken(projects, values.name, project?.id)) {
      form.setError("name", { message: NAME_TAKEN_MESSAGE }, { shouldFocus: true });
      return;
    }
    const data = {
      name: values.name,
      client: values.client,
      hourlyRate: values.hourlyRate ? parseFloat(values.hourlyRate) : undefined,
      color: values.color,
      isBillable: values.isBillable,
    };

    setIsSaving(true);
    try {
      let projectId = project?.id;
      if (mode === "add") {
        projectId = addProject(data).id;
        toast({
          title: "Project added",
          description: `"${values.name}" has been added.`,
        });
      } else if (mode === "edit" && project) {
        updateProject(project.id, data);
        toast({
          title: "Project updated",
          description: `"${values.name}" has been updated.`,
        });
      }

      if ((await forceSyncToDatabase()) === false) {
        toast({
          title: "Not everything was saved",
          description: "Your changes are still here. Check your connection, then save again from the sidebar.",
          variant: "destructive",
        });
      }

      // Report context lives in the account profile, not the projects table.
      // One auth call, and only when the value changed.
      if (isAuthenticated && isReportContextId(values.reportContext)) {
        if (projectId) {
          const { error } = await saveProjectReportContext(
            user,
            projectId,
            values.reportContext as ReportContextId
          );
          if (error) {
            toast({
              title: "Report context not saved",
              description: "The project was saved, but its report context could not be. Try again later.",
              variant: "destructive",
            });
          }
        }
      }
      onOpenChange(false);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Form {...form}>
      <FormDialog
        open={open}
        onClose={() => onOpenChange(false)}
        title={mode === "add" ? "Add Project" : "Edit Project"}
        description={mode === "add" ? "Add a project to track time against." : "Update this project's details."}
        submitLabel={mode === "add" ? "Add Project" : "Save Changes"}
        isSubmitting={isSaving}
        onSubmit={form.handleSubmit(onSubmit)}
      >
        <div className="space-y-5">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Project Name <span className="text-destructive" aria-hidden="true">*</span>
                </FormLabel>
                <FormControl>
                  <Input placeholder="Enter project name" required {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="client"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Client Name <span className="text-destructive" aria-hidden="true">*</span>
                </FormLabel>
                {isAddingClient ? (
                  <div className="flex items-center space-x-2">
                    <Input
                      autoFocus
                      value={newClientName}
                      onChange={(e) => setNewClientName(e.target.value)}
                      onKeyDown={(e) => {
                        // Enter adds the client; it must not submit the whole project form
                        if (e.key === "Enter") {
                          e.preventDefault();
                          void handleAddClientInline();
                        }
                      }}
                      placeholder="New client name"
                    />
                    <Button type="button" size="sm" onClick={handleAddClientInline}>
                      Add
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setIsAddingClient(false);
                        setNewClientName("");
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                ) : (
                  <FormControl>
                    <ResponsiveSelect
                      value={field.value}
                      onValueChange={(value) => {
                        if (value === "__add_new__") {
                          setIsAddingClient(true);
                          return;
                        }
                        field.onChange(value);
                      }}
                      placeholder="Select a client"
                      options={[
                        ...activeClients.map((c) => ({ value: c.name, label: c.name })),
                        ...(clientValue && !clients.some((c) => c.name === clientValue)
                          ? [{ value: clientValue, label: `${clientValue} (unmanaged)`, disabled: true }]
                          : []),
                        { value: "__add_new__", label: "+ Add new client" },
                      ]}
                    />
                  </FormControl>
                )}
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="grid grid-cols-2 gap-3">
            <FormField
              control={form.control}
              name="hourlyRate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Hourly Rate ($)</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      step="0.01"
                      placeholder="0.00"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="color"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Project Color</FormLabel>
                  <div className="flex items-center space-x-2">
                    <FormControl>
                      <Input
                        type="color"
                        className="w-16 h-10"
                        {...field}
                      />
                    </FormControl>
                    <span className="text-sm text-muted-foreground">
                      {field.value}
                    </span>
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <FormField
            control={form.control}
            name="isBillable"
            render={({ field }) => (
              <FormItem>
                <div className="flex items-center space-x-2">
                  <FormControl>
                    <Checkbox
                      id="project-billable"
                      checked={field.value}
                      onCheckedChange={(checked) => field.onChange(checked === true)}
                      aria-describedby="project-billable-hint"
                    />
                  </FormControl>
                  <Label htmlFor="project-billable" className="text-sm font-medium">
                    Billable project
                  </Label>
                  <span id="project-billable-hint" className="text-xs text-muted-foreground">
                    (Tasks in this project can generate revenue)
                  </span>
                </div>
              </FormItem>
            )}
          />

          {isAuthenticated && (
            <FormField
              control={form.control}
              name="reportContext"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Report context</FormLabel>
                  <FormControl>
                    <ResponsiveSelect
                      value={field.value}
                      onValueChange={field.onChange}
                      options={REPORT_CONTEXTS.map((c) => ({ value: c.id, label: c.label }))}
                      aria-describedby="project-report-context-help"
                    />
                  </FormControl>
                  <p id="project-report-context-help" className="text-xs text-muted-foreground">
                    {isReportContextId(reportContextValue)
                      ? getReportContextHelp(reportContextValue)
                      : getReportContextHelp(DEFAULT_REPORT_CONTEXT)}{" "}
                    Default writing context for this project&apos;s Full Report.
                  </p>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}
        </div>
      </FormDialog>
    </Form>
  );
};
