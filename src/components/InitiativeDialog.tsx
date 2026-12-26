import React, { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Target } from "lucide-react";
import * as RadioGroup from "@radix-ui/react-radio-group";
import { FieldError } from "@/components/entity-form/FieldError";
import { NameField } from "@/components/entity-form/NameField";
import { TextField } from "@/components/entity-form/TextField";
import { FormDialog } from "@/components/FormDialog";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ResponsiveSelect } from "@/components/ui/responsive-select";
import { Initiative, InitiativeStatus } from "@/contexts/TimeTrackingContext";
import { useIsMobile } from "@/hooks/use-mobile";
import { useTimeTracking } from "@/hooks/useTimeTracking";
import { useUndoableDelete } from "@/hooks/useUndoableDelete";
import {
  getQuarterEndDate,
  isDeadlineBeforeCreation,
  isDeadlineBeforeStart,
  parseLocalDate,
  toLocalDateString,
} from "@/utils/initiativeUtils";

interface InitiativeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "add" | "edit";
  /** Preselects the project when adding (e.g. the page's project filter). */
  projectId?: string;
  initiative?: Initiative;
}

const STATUS_OPTIONS: { value: InitiativeStatus; label: string }[] = [
  { value: "not_started", label: "Not started" },
  { value: "in_progress", label: "In progress" },
  { value: "on_hold", label: "On hold" },
  { value: "blocked", label: "Blocked" },
  { value: "done", label: "Done" },
  { value: "cancelled", label: "Cancelled" },
];

const QUARTER_OPTIONS = [1, 2, 3, 4].map((q) => ({ value: String(q), label: `Q${q}` }));

export const InitiativeDialog: React.FC<InitiativeDialogProps> = ({
  open,
  onOpenChange,
  mode,
  projectId,
  initiative,
}) => {
  const { projects, addInitiative, updateInitiative, deleteInitiative, restoreDeletedInitiative } =
    useTimeTracking();
  const isMobile = useIsMobile();
  const { confirmDelete } = useUndoableDelete<Initiative>();

  const [isSaving, setIsSaving] = React.useState(false);

  const initiativeFormSchema = z
    .object({
      projectId: z.string().trim().min(1, "Choose a project."),
      name: z.string().trim().min(1, "Name is required."),
      goal: z.string().trim(),
      status: z.enum(["not_started", "in_progress", "on_hold", "blocked", "done", "cancelled"]),
      startDate: z.string().trim(),
      deadlineType: z.enum(["date", "quarter"]),
      deadlineDate: z.string().trim(),
      deadlineQuarter: z.string().trim(),
      deadlineYear: z.string().trim(),
    })
    .superRefine((values, ctx) => {
      if (values.deadlineType === "date") {
        if (!values.deadlineDate) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Deadline date is required.",
            path: ["deadlineDate"],
          });
        }
      } else {
        // One at a time: they share the room under the two fields.
        if (values.deadlineYear && !/^\d{4}$/.test(values.deadlineYear)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Enter a 4-digit year.",
            path: ["deadlineYear"],
          });
        } else if (!values.deadlineQuarter || !values.deadlineYear) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Choose a quarter and a year.",
            path: ["deadlineQuarter"],
          });
        }
      }

      const createdAt = initiative?.createdAt ?? new Date().toISOString();
      let deadline: Date | null = null;
      if (values.deadlineType === "date") {
        deadline = values.deadlineDate ? parseLocalDate(values.deadlineDate) : null;
      } else {
        const quarter = Number(values.deadlineQuarter);
        const year = Number(values.deadlineYear);
        const validYear = /^\d{4}$/.test(values.deadlineYear);
        deadline = quarter && validYear ? getQuarterEndDate(quarter, year) : null;
      }
      const deadlinePath = values.deadlineType === "date" ? "deadlineDate" : "deadlineYear";
      if (deadline && values.startDate) {
        // An explicit start date supersedes the creation-date floor, so past
        // initiatives can be logged retroactively.
        if (isDeadlineBeforeStart(parseLocalDate(values.startDate), deadline)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Deadline must be on or after the start date.",
            path: [deadlinePath],
          });
        }
      } else if (deadline && isDeadlineBeforeCreation(createdAt, deadline)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Deadline must be on or after the initiative's creation date.",
          path: [deadlinePath],
        });
      }
    });

  type InitiativeFormValues = z.infer<typeof initiativeFormSchema>;

  // Deadline pickers open pre-filled with today / the current year. The
  // quarter itself is left for the user to choose.
  const today = new Date();
  const todayString = toLocalDateString(today);
  const currentYearString = String(today.getFullYear());

  const defaultFormValues: InitiativeFormValues = {
    projectId: projectId ?? "",
    name: "",
    goal: "",
    status: "not_started",
    startDate: "",
    deadlineType: "date",
    deadlineDate: todayString,
    deadlineQuarter: "",
    deadlineYear: currentYearString,
  };

  const form = useForm<InitiativeFormValues>({
    resolver: zodResolver(initiativeFormSchema),
    mode: "onSubmit",
    defaultValues: defaultFormValues,
  });

  useEffect(() => {
    if (!open) return;
    if (mode === "edit" && initiative) {
      form.reset({
        projectId: initiative.projectId,
        name: initiative.name,
        goal: initiative.goal,
        status: initiative.status,
        startDate: initiative.startDate ?? "",
        deadlineType: initiative.deadlineType,
        // Fall back to the add-mode defaults so switching deadline type on an
        // existing initiative also opens pre-filled.
        deadlineDate: initiative.deadlineDate ?? defaultFormValues.deadlineDate,
        deadlineQuarter: initiative.deadlineQuarter ? String(initiative.deadlineQuarter) : "",
        deadlineYear: initiative.deadlineYear ? String(initiative.deadlineYear) : defaultFormValues.deadlineYear,
      });
    } else {
      form.reset(defaultFormValues);
    }
    setIsSaving(false);
    // defaultFormValues is a fresh object literal each render; only `open`/`mode`/`initiative` should retrigger this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mode, initiative, projectId, form]);

  // Active projects, plus the initiative's own project if it has since been archived.
  const projectOptions = React.useMemo(
    () =>
      projects
        .filter((p) => !p.archived || p.id === initiative?.projectId)
        .map((p) => ({ value: p.id, label: p.name })),
    [projects, initiative?.projectId]
  );

  const deadlineType = form.watch("deadlineType");

  const handleDelete = () => {
    if (!initiative) return;
    deleteInitiative(initiative.id);
    confirmDelete(initiative, restoreDeletedInitiative, {
      title: "Initiative deleted",
      description: `"${initiative.name}" has been deleted.`,
    });
    onOpenChange(false);
  };

  const onSubmit = async (values: InitiativeFormValues) => {
    const deadlineFields: Pick<Initiative, "deadlineType" | "deadlineDate" | "deadlineQuarter" | "deadlineYear"> =
      values.deadlineType === "date"
        ? { deadlineType: "date", deadlineDate: values.deadlineDate || undefined, deadlineQuarter: undefined, deadlineYear: undefined }
        : {
            deadlineType: "quarter",
            deadlineDate: undefined,
            deadlineQuarter: values.deadlineQuarter ? Number(values.deadlineQuarter) : undefined,
            deadlineYear: values.deadlineYear ? Number(values.deadlineYear) : undefined,
          };

    setIsSaving(true);
    try {
      if (mode === "add") {
        addInitiative({
          projectId: values.projectId,
          name: values.name,
          goal: values.goal,
          status: values.status,
          startDate: values.startDate || undefined,
          ...deadlineFields,
        });
      } else if (mode === "edit" && initiative) {
        updateInitiative(initiative.id, {
          name: values.name,
          goal: values.goal,
          status: values.status,
          startDate: values.startDate || undefined,
          ...deadlineFields,
        });
      }
      onOpenChange(false);
    } finally {
      setIsSaving(false);
    }
  };

  const startField = (
    <TextField
      control={form.control}
      name="startDate"
      label={
        <>
          Start date <span className="font-normal text-muted-foreground">(optional)</span>
        </>
      }
      type="date"
    />
  );

  return (
    <Form {...form}>
      <FormDialog
        open={open}
        onClose={() => onOpenChange(false)}
        title={mode === "add" ? "New initiative" : "Edit initiative"}
        description={
          mode === "add"
            ? "Plan an outcome for a project, with a goal and a deadline."
            : "Update this initiative."
        }
        submitLabel={mode === "add" ? "Add initiative" : "Save initiative"}
        isSubmitting={isSaving}
        onSubmit={form.handleSubmit(onSubmit)}
        titleBar
        secondaryAction={
          mode === "edit" ? (
            <Button
              type="button"
              variant="outline"
              className="bg-transparent text-destructive hover:bg-destructive hover:text-secondary sm:mr-auto"
              onClick={handleDelete}
              disabled={isSaving}
            >
              Delete
            </Button>
          ) : undefined
        }
      >
        <NameField
          control={form.control}
          name="name"
          label="Initiative name"
          placeholder="Redesign onboarding"
          mark={<Target aria-hidden="true" data-slot="initiative-mark" />}
        />

        <div data-slot="entity-pair">
          <FormField
            control={form.control}
            name="projectId"
            render={({ field }) => (
              <FormItem data-slot="entity-field">
                <FormLabel>Project</FormLabel>
                <FormControl>
                  <ResponsiveSelect
                    value={field.value}
                    onValueChange={field.onChange}
                    options={projectOptions}
                    placeholder="Choose a project"
                    disabled={mode === "edit"}
                  />
                </FormControl>
                {mode === "edit" && <FormDescription>Stays the same, since its linked tasks do too.</FormDescription>}
                <FieldError />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="status"
            render={({ field }) => (
              <FormItem data-slot="entity-field">
                <FormLabel>Status</FormLabel>
                <FormControl>
                  <ResponsiveSelect value={field.value} onValueChange={field.onChange} options={STATUS_OPTIONS} />
                </FormControl>
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="goal"
          render={({ field }) => (
            <FormItem data-slot="entity-field">
              <FormLabel>Goal</FormLabel>
              <FormControl>
                <Textarea
                  className="min-h-0"
                  rows={2}
                  placeholder="What outcome does this initiative commit to?"
                  {...field}
                />
              </FormControl>
            </FormItem>
          )}
        />

        <div data-slot="initiative-dates">
          {/* On phones it goes last, so the deadline fits beside its switch. */}
          {!isMobile && startField}
          <FormField
            control={form.control}
            name="deadlineType"
            render={({ field }) => (
              <div data-slot="entity-field">
                <span id="initiative-due-by" data-slot="entity-group-label">
                  Due by
                </span>
                <RadioGroup.Root
                  data-slot="billing-switch"
                  aria-labelledby="initiative-due-by"
                  orientation="horizontal"
                  value={field.value}
                  onValueChange={field.onChange}
                >
                  <RadioGroup.Item value="date">A date</RadioGroup.Item>
                  <RadioGroup.Item value="quarter">A quarter</RadioGroup.Item>
                </RadioGroup.Root>
              </div>
            )}
          />
          {deadlineType === "date" ? (
            <TextField control={form.control} name="deadlineDate" label="Deadline" type="date" />
          ) : (
            <div data-slot="entity-pair">
              <FormField
                control={form.control}
                name="deadlineQuarter"
                render={({ field }) => (
                  <FormItem data-slot="entity-field">
                    <FormLabel>Quarter</FormLabel>
                    <FormControl>
                      <ResponsiveSelect
                        value={field.value}
                        onValueChange={field.onChange}
                        options={QUARTER_OPTIONS}
                        placeholder="Pick"
                      />
                    </FormControl>
                    <FieldError />
                  </FormItem>
                )}
              />
              <TextField control={form.control} name="deadlineYear" label="Year" inputMode="numeric" />
            </div>
          )}
          {isMobile && startField}
        </div>
      </FormDialog>
    </Form>
  );
};
