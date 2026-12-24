import React, { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { BillingField } from "@/components/entity-form/BillingField";
import { ColorField } from "@/components/entity-form/ColorField";
import { NameField } from "@/components/entity-form/NameField";
import { showNotSavedToast } from "@/components/entity-form/notSavedToast";
import { TextField } from "@/components/entity-form/TextField";
import { CategoryBlaze } from "@/components/EntityMark";
import { FormDialog } from "@/components/FormDialog";
import { Form } from "@/components/ui/form";
import type { TaskCategory } from "@/config/categories";
import { toast } from "@/hooks/use-toast";
import { useTimeTracking } from "@/hooks/useTimeTracking";
import { ENTITY_COLORS, getUnusedColor } from "@/utils/entityColors";

interface CategoryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "add" | "edit";
  category?: TaskCategory;
}

const categoryFormSchema = z.object({
  name: z.string().trim().min(1, "Give the category a name"),
  description: z.string().trim(),
  color: z.string(),
  isBillable: z.boolean(),
});

type CategoryFormValues = z.infer<typeof categoryFormSchema>;

const emptyValues: CategoryFormValues = {
  name: "",
  description: "",
  color: ENTITY_COLORS[0].value,
  isBillable: true,
};

export const CategoryDialog: React.FC<CategoryDialogProps> = ({ open, onOpenChange, mode, category }) => {
  const { categories, addCategory, updateCategory, forceSyncToDatabase } = useTimeTracking();
  const [isSaving, setIsSaving] = useState(false);

  const form = useForm<CategoryFormValues>({
    resolver: zodResolver(categoryFormSchema),
    // Not on blur: an error appearing there would move the button being pressed.
    mode: "onSubmit",
    defaultValues: emptyValues,
  });
  const { control, setValue } = form;
  const [color, isBillable] = form.watch(["color", "isBillable"]);

  useEffect(() => {
    if (!open) return;
    if (mode === "edit" && category) {
      form.reset({
        name: category.name,
        description: category.description || "",
        color: category.color || ENTITY_COLORS[0].value,
        isBillable: category.isBillable !== false,
      });
    } else {
      form.reset({ ...emptyValues, color: getUnusedColor(categories) });
    }
    setIsSaving(false);
    // The list is read once on open: a change mid-edit must not reset the form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mode, category, form]);

  const onSubmit = async (values: CategoryFormValues) => {
    const data = { ...values, description: values.description || undefined };

    setIsSaving(true);
    try {
      if (mode === "add") addCategory(data);
      else if (category) updateCategory(category.id, data);

      if ((await forceSyncToDatabase()) === false) {
        showNotSavedToast();
      } else {
        toast({ title: mode === "add" ? "Category added" : "Category saved", description: `"${values.name}"` });
      }
      onOpenChange(false);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Form {...form}>
      <FormDialog
        titleBar
        open={open}
        onClose={() => onOpenChange(false)}
        title={mode === "add" ? "New category" : "Edit category"}
        description="Categories sort your tasks by the kind of work."
        submitLabel={mode === "add" ? "Add category" : "Save category"}
        isSubmitting={isSaving}
        onSubmit={form.handleSubmit(onSubmit)}
      >
        <NameField
          control={control}
          name="name"
          label="Category name"
          placeholder="A kind of work"
          mark={<CategoryBlaze color={color} />}
        />
        <div data-slot="entity-columns">
          <TextField control={control} name="description" label="Description" autoComplete="off" />
          <BillingField isBillable={isBillable} onChange={(value) => setValue("isBillable", value, { shouldDirty: true })} />
        </div>
        <ColorField
          key={open ? "open" : "closed"}
          color={color}
          onChange={(value) => setValue("color", value, { shouldDirty: true })}
          mark={CategoryBlaze}
        />
      </FormDialog>
    </Form>
  );
};
