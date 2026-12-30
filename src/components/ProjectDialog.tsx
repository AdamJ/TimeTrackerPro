import React, { useEffect, useState } from "react";
import { type FieldErrors, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { BillingField } from "@/components/entity-form/BillingField";
import { ColorField } from "@/components/entity-form/ColorField";
import { FieldError } from "@/components/entity-form/FieldError";
import { NameField } from "@/components/entity-form/NameField";
import { showNotSavedToast } from "@/components/entity-form/notSavedToast";
import { TextField } from "@/components/entity-form/TextField";
import { ProjectTrail } from "@/components/EntityMark";
import { FormDialog } from "@/components/FormDialog";
import { Form, FormControl, FormField, FormItem, FormLabel } from "@/components/ui/form";
import { ResponsiveSelect } from "@/components/ui/responsive-select";
import type { Project } from "@/contexts/TimeTrackingContext";
import { useIsMobile } from "@/hooks/use-mobile";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { useTimeTracking } from "@/hooks/useTimeTracking";
import { getReportProfile, saveProjectReportContext } from "@/lib/reportProfile";
import { ENTITY_COLORS, getUnusedColor } from "@/utils/entityColors";
import { formatRate, parseRate } from "@/utils/hourlyRate";
import { DEFAULT_REPORT_CONTEXT, isReportContextId, REPORT_CONTEXTS } from "@/utils/reportUtils";
import { isNameTaken } from "@/utils/settingsUtils";

interface ProjectDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "add" | "edit";
  project?: Project;
  /** The client a new project starts with. */
  defaultClient?: string;
}

const NEW_CLIENT = "__new_client__";
const CLIENT_FIELD_ID = "project-client";

const projectFormSchema = z
  .object({
    name: z.string().trim().min(1, "Give the project a name"),
    client: z.string(),
    /** The client is typed in `newClient` instead of picked. */
    isNewClient: z.boolean(),
    newClient: z.string().trim(),
    hourlyRate: z.string(),
    color: z.string(),
    isBillable: z.boolean(),
    reportContext: z.string(),
  })
  .superRefine((values, ctx) => {
    if (values.isNewClient ? !values.newClient : !values.client) {
      ctx.addIssue(
        values.isNewClient
          ? { code: "custom", path: ["newClient"], message: "Give the client a name" }
          : { code: "custom", path: ["client"], message: "Choose a client" }
      );
    }
    // The rate isn't shown, or used, when the project isn't billable.
    if (values.isBillable && parseRate(values.hourlyRate) === null) {
      ctx.addIssue({ code: "custom", path: ["hourlyRate"], message: "Enter a rate like 95 or 95.50" });
    }
  });

type ProjectFormValues = z.infer<typeof projectFormSchema>;

const emptyValues: ProjectFormValues = {
  name: "",
  client: "",
  isNewClient: false,
  newClient: "",
  hourlyRate: "",
  color: ENTITY_COLORS[0].value,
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
  const { projects, clients, addClient, persistClient, addProject, updateProject, forceSyncToDatabase, loadFullArchive } =
    useTimeTracking();
  const { isAuthenticated, user } = useAuth();
  const isMobile = useIsMobile();
  const [isSaving, setIsSaving] = useState(false);

  const form = useForm<ProjectFormValues>({
    resolver: zodResolver(projectFormSchema),
    // Not on blur: an error appearing there would move the button being pressed.
    mode: "onSubmit",
    defaultValues: emptyValues,
  });
  const { control, setValue } = form;
  const [client, isNewClient, color, isBillable, rateText] = form.watch([
    "client",
    "isNewClient",
    "color",
    "isBillable",
    "hourlyRate",
  ]);

  const activeClients = clients.filter((c) => !c.archived);

  useEffect(() => {
    if (!open) return;
    if (mode === "edit" && project) {
      form.reset({
        ...emptyValues,
        name: project.name,
        client: project.client,
        hourlyRate: project.hourlyRate ? formatRate(project.hourlyRate) : "",
        color: project.color || ENTITY_COLORS[0].value,
        isBillable: project.isBillable !== false,
        reportContext: getReportProfile(user).projectContexts[project.id] ?? DEFAULT_REPORT_CONTEXT,
      });
    } else {
      form.reset({
        ...emptyValues,
        client: defaultClient,
        isNewClient: !defaultClient && activeClients.length === 0,
        color: getUnusedColor(projects),
      });
    }
    setIsSaving(false);
    // The lists and the user are read once on open: a change mid-edit must not reset the form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mode, project, defaultClient, form]);

  const switchClientField = (toNew: boolean) => {
    setValue("isNewClient", toNew);
    form.clearErrors(["client", "newClient"]);
    // The field that was in use is gone, so the one in its place gets the focus.
    requestAnimationFrame(() => {
      if (toNew) form.setFocus("newClient");
      else document.getElementById(CLIENT_FIELD_ID)?.focus();
    });
  };

  // The select can't be focused by react-hook-form, so it gets the focus here when it has the first problem.
  const onInvalid = (errors: FieldErrors<ProjectFormValues>) => {
    if (errors.client && !errors.name) document.getElementById(CLIENT_FIELD_ID)?.focus();
  };

  const onSubmit = async (values: ProjectFormValues) => {
    // Tasks find their project by name, so two can't share one.
    if (values.name !== project?.name && isNameTaken(projects, values.name, project?.id)) {
      form.setError("name", { message: "Another project already has this name" }, { shouldFocus: true });
      return;
    }
    // A typed client that is already in the list is that client.
    const known = values.isNewClient ? clients.find((c) => isNameTaken([c], values.newClient)) : undefined;
    if (known?.archived) {
      form.setError(
        "newClient",
        { message: "This client is archived. Restore it in Settings first" },
        { shouldFocus: true }
      );
      return;
    }

    setIsSaving(true);
    try {
      // Every past task has to follow a new name, or its revenue and invoices lose it.
      if (project && values.name !== project.name && !(await loadFullArchive())) {
        toast({
          title: "Project not saved",
          description: "Your older days need the new name too, and they couldn’t be loaded. Check your connection and try again.",
          variant: "destructive",
        });
        return;
      }
      let isSaved = true;
      if (values.isNewClient && !known) {
        const created = addClient({ name: values.newClient });
        if (created) isSaved = await persistClient(created);
      }

      const data = {
        name: values.name,
        client: values.isNewClient ? (known?.name ?? values.newClient) : values.client,
        hourlyRate: parseRate(values.hourlyRate) || undefined,
        color: values.color,
        isBillable: values.isBillable,
      };
      let projectId = project?.id;
      if (mode === "add") projectId = addProject(data).id;
      else if (project) updateProject(project.id, data);

      if ((await forceSyncToDatabase()) === false) isSaved = false;
      if (isSaved) {
        toast({ title: mode === "add" ? "Project added" : "Project saved", description: `"${values.name}"` });
      } else {
        showNotSavedToast();
      }

      // The report style lives in the account profile, not the projects table.
      // One auth call, and only when the value changed.
      if (isAuthenticated && projectId && isReportContextId(values.reportContext)) {
        const { error } = await saveProjectReportContext(user, projectId, values.reportContext);
        if (error) {
          toast({
            title: "Full Report style not saved",
            description: "The rest of the project was saved. Try the style again later.",
            variant: "destructive",
          });
        }
      }
      onOpenChange(false);
    } finally {
      setIsSaving(false);
    }
  };

  const rate = parseRate(rateText);
  const oldRate = mode === "edit" ? project?.hourlyRate : undefined;
  const rateHint =
    oldRate && rate !== null && (rate ?? 0) !== oldRate
      ? `Was $${formatRate(oldRate)}. Past days show revenue at the new rate too.`
      : undefined;

  const reportStyle = isAuthenticated && (
    <FormField
      control={control}
      name="reportContext"
      render={({ field }) => (
        <FormItem data-slot="entity-field">
          <FormLabel>Full Report style</FormLabel>
          <FormControl>
            <ResponsiveSelect
              value={field.value}
              onValueChange={field.onChange}
              options={REPORT_CONTEXTS.map((c) => ({ value: c.id, label: c.label }))}
            />
          </FormControl>
        </FormItem>
      )}
    />
  );

  return (
    <Form {...form}>
      <FormDialog
        titleBar
        open={open}
        onClose={() => onOpenChange(false)}
        title={mode === "add" ? "New project" : "Edit project"}
        description="Tasks get their client and hourly rate from their project."
        submitLabel={mode === "add" ? "Add project" : "Save project"}
        isSubmitting={isSaving}
        onSubmit={form.handleSubmit(onSubmit, onInvalid)}
      >
        <NameField
          control={control}
          name="name"
          label="Project name"
          placeholder="What you’re working on"
          mark={<ProjectTrail color={color} />}
        />
        <div data-slot="entity-columns">
          {isNewClient ? (
            <TextField
              control={control}
              name="newClient"
              label="New client"
              autoComplete="off"
              labelAction={
                activeClients.length > 0 && (
                  <button type="button" data-slot="entity-field-link" onClick={() => switchClientField(false)}>
                    Choose from the list
                  </button>
                )
              }
            />
          ) : (
            <FormField
              control={control}
              name="client"
              render={({ field }) => (
                <FormItem data-slot="entity-field">
                  <FormLabel htmlFor={CLIENT_FIELD_ID}>Client</FormLabel>
                  <FormControl>
                    <ResponsiveSelect
                      id={CLIENT_FIELD_ID}
                      value={field.value}
                      onValueChange={(value) => {
                        if (value === NEW_CLIENT) switchClientField(true);
                        // Radix reports an empty value of its own when the options change.
                        else if (value) setValue("client", value, { shouldValidate: true, shouldDirty: true });
                      }}
                      placeholder="Who it’s for"
                      options={[
                        ...activeClients.map((c) => ({ value: c.name, label: c.name })),
                        // An archived client of a project that is being edited.
                        ...(client && !activeClients.some((c) => c.name === client)
                          ? [{ value: client, label: client }]
                          : []),
                        { value: NEW_CLIENT, label: "New client…" },
                      ]}
                    />
                  </FormControl>
                  <FieldError />
                </FormItem>
              )}
            />
          )}
          {!isMobile && reportStyle}
        </div>
        <div data-slot="entity-columns">
          <BillingField isBillable={isBillable} onChange={(value) => setValue("isBillable", value, { shouldDirty: true })} />
          {isBillable && (
            <TextField
              control={control}
              name="hourlyRate"
              label="Hourly rate"
              inputMode="decimal"
              autoComplete="off"
              prefix="$"
              suffix="an hour"
              hint={rateHint}
            />
          )}
        </div>
        <ColorField
          key={open ? "open" : "closed"}
          color={color}
          onChange={(value) => setValue("color", value, { shouldDirty: true })}
          mark={ProjectTrail}
        />
        {isMobile && reportStyle}
      </FormDialog>
    </Form>
  );
};
