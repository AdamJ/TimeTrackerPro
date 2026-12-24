import React from "react";
import type { Task } from "@/contexts/TimeTrackingContext";
import type { TaskCategory } from "@/config/categories";
import { MarkdownDisplay } from "@/components/MarkdownDisplay";

interface TaskMetaProps {
  task: Task;
  category?: TaskCategory;
}

/** Project, client, category blaze, and (on wider screens) the description. */
export const TaskMeta: React.FC<TaskMetaProps> = ({ task, category }) => (
  <>
    {(task.project || task.client || category) && (
      <p data-slot="task-meta">
        {task.project && <span data-slot="task-project">{task.project}</span>}
        {task.client && <span data-slot="task-client">{task.client}</span>}
        {category && (
          <span data-slot="task-category">
            <span
              data-slot="blaze"
              aria-hidden="true"
              style={{ "--blaze": category.color } as React.CSSProperties}
            />
            {category.name}
          </span>
        )}
      </p>
    )}
    {task.description && (
      <div data-slot="task-description">
        {/* Blank lines are already spacing between blocks; pre-wrap would add them twice. */}
        <MarkdownDisplay content={task.description} className="whitespace-normal!" />
      </div>
    )}
  </>
);
