import React, { useRef, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { SettingsConfirm } from "@/components/settings/SettingsConfirm";
import { SettingsMenu } from "@/components/settings/SettingsMenu";
import { Button } from "@/components/ui/button";
import type { TaskCategory } from "@/config/categories";
import { useIsMobile } from "@/hooks/use-mobile";
import { useTimeTracking } from "@/hooks/useTimeTracking";

interface CategoriesTabProps {
  onAddCategory: () => void;
  onEditCategory: (category: TaskCategory) => void;
}

export const CategoriesTab: React.FC<CategoriesTabProps> = ({ onAddCategory, onEditCategory }) => {
  const { categories, loading, deleteCategory, forceSyncToDatabase } = useTimeTracking();
  const isMobile = useIsMobile();
  const [deleting, setDeleting] = useState<TaskCategory | null>(null);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const sheetRef = useRef<HTMLDivElement>(null);

  const askToDelete = (category: TaskCategory) => {
    setDeleting(category);
    setIsDeleteOpen(true);
  };

  return (
    <div ref={sheetRef} data-slot="task-sheet" tabIndex={-1} className="outline-hidden">
      {categories.length === 0 && !loading ? (
        <div data-slot="settings-empty">
          <p>No categories yet. They sort your tasks by the kind of work, such as design or meetings.</p>
          <Button variant="outline" className="h-11 border" onClick={onAddCategory}>
            <Plus aria-hidden="true" />
            Add category
          </Button>
        </div>
      ) : (
        <ul data-slot="category-list" aria-label="Categories" style={{ "--category-rows": Math.ceil(categories.length / 2) } as React.CSSProperties}>
          {categories.map((category) => (
            <li key={category.id} data-slot="settings-row">
              <span data-slot="category-mark" aria-hidden="true" style={{ backgroundColor: category.color }} />
              <div>
                <h2 data-slot="settings-row-name">
                  <button type="button" onClick={() => onEditCategory(category)}>
                    <span className="sr-only">Edit </span>
                    {category.name}
                  </button>
                </h2>
                {(category.description || category.isBillable === false) && (
                  <p data-slot="category-note">
                    {category.isBillable === false && <strong>Not billable</strong>}
                    {category.isBillable === false && category.description && ". "}
                    {category.description}
                  </p>
                )}
              </div>
              {isMobile ? (
                <SettingsMenu
                  name={category.name}
                  items={[
                    { label: "Edit category", icon: Pencil, run: () => onEditCategory(category) },
                    { label: "Delete category", icon: Trash2, destructive: true, run: () => askToDelete(category) },
                  ]}
                />
              ) : (
                <>
                  <Pencil data-slot="settings-row-edit" aria-hidden="true" />
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-11"
                    aria-label={`Delete ${category.name}`}
                    onClick={() => askToDelete(category)}
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      <SettingsConfirm
        open={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        title={`Delete ${deleting?.name}?`}
        description={`Tasks in this category keep their time but lose the category.${
          deleting?.isBillable === false ? " Their time can then count as billable." : ""
        } This can’t be undone.`}
        action="Delete category"
        onConfirm={() => {
          if (!deleting) return;
          deleteCategory(deleting.id);
          void forceSyncToDatabase();
        }}
        fallbackRef={sheetRef}
      />
    </div>
  );
};
