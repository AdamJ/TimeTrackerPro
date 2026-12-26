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
  FormDescription,
  FormMessage,
} from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ResponsiveSelect } from "@/components/ui/responsive-select";
import { Initiative, InitiativeStatus, InitiativeDeadlineType } from "@/contexts/TimeTrackingContext";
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
        if (!values.deadlineQuarter || !values.deadlineYear) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Choose a quarter and a year.",
            path: ["deadlineQuarter"],
          });
        }
        if (values.deadlineYear && !/^\d{4}$/.test(values.deadlineYear)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Enter a 4-digit year.",
            path: ["deadlineYear"],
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

  return (
    <Form {...form}>
      <FormDialog
        open={open}
        onClose={() => onOpenChange(false)}
        title={mode === "add" ? "Add Initiative" : "Edit Initiative"}
        description={
          mode === "add"
            ? "Plan an outcome for a project, with a goal and a deadline."
            : "Update this initiative."
        }
        submitLabel={mode === "add" ? "Add Initiative" : "Save Changes"}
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
        <div className="space-y-5">
          <FormField
            control={form.control}
            name="projectId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Project <span className="text-destructive" aria-hidden="true">*</span>
                </FormLabel>
                <FormControl>
                  <ResponsiveSelect
                    value={field.value}
                    onValueChange={field.onChange}
                    options={projectOptions}
                    placeholder="Choose a project"
                    disabled={mode === "edit"}
                  />
                </FormControl>
                {mode === "edit" && (
                  <FormDescription>
                    An initiative stays with its project, since its linked tasks belong to that project.
                  </FormDescription>
                )}
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Name <span className="text-destructive" aria-hidden="true">*</span>
                </FormLabel>
                <FormControl>
                  <Input placeholder="Redesign onboarding" required {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="goal"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Goal</FormLabel>
                <FormControl>
                  <Textarea placeholder="What outcome does this initiative commit to?" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="status"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Status</FormLabel>
                <FormControl>
                  <ResponsiveSelect
                    value={field.value}
                    onValueChange={field.onChange}
                    options={STATUS_OPTIONS}
                    disabled={mode === "add"}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="startDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Start date</FormLabel>
                <FormControl>
                  <Input type="date" {...field} />
                </FormControl>
                <FormDescription>
                  Optional. Defaults to the date the initiative was created.
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

          <div role="group" aria-label="Deadline type" className="flex gap-2">
            <Button
              type="button"
              variant={deadlineType === "date" ? "default" : "outline"}
              aria-pressed={deadlineType === "date"}
              onClick={() => form.setValue("deadlineType", "date" as InitiativeDeadlineType)}
            >
              Specific date
            </Button>
            <Button
              type="button"
              variant={deadlineType === "quarter" ? "default" : "outline"}
              aria-pressed={deadlineType === "quarter"}
              onClick={() => form.setValue("deadlineType", "quarter" as InitiativeDeadlineType)}
            >
              Quarter
            </Button>
          </div>

          {deadlineType === "date" ? (
            <FormField
              control={form.control}
              name="deadlineDate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Deadline date</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <FormField
                control={form.control}
                name="deadlineQuarter"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Deadline quarter</FormLabel>
                    <FormControl>
                      <ResponsiveSelect
                        value={field.value}
                        onValueChange={field.onChange}
                        options={QUARTER_OPTIONS}
                        placeholder="Quarter"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="deadlineYear"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Deadline year</FormLabel>
                    <FormControl>
                      <Input type="number" placeholder="2027" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          )}
        </div>
      </FormDialog>
    </Form>
  );
};
