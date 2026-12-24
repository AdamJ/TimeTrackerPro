import React, { useId } from "react";
import * as RadioGroup from "@radix-ui/react-radio-group";
import type { PlannedTask } from "@/contexts/TimeTrackingContext";
import { RULE_WIDTH, wavyRulePath } from "@/utils/trailMap";

interface BoardTaskPickerProps {
  tasks: PlannedTask[];
  value: string;
  onValueChange: (taskId: string) => void;
  /** The initiative the chosen task counts toward, if any. */
  initiativeName?: string;
}

/** Open Task board tasks as a scrolling radio list. Styled in `src/styles/form-dialog.css`. */
export const BoardTaskPicker: React.FC<BoardTaskPickerProps> = ({
  tasks,
  value,
  onValueChange,
  initiativeName,
}) => {
  const id = useId();
  return (
    <div>
      <p id={`${id}-label`} className="mb-2 text-sm font-medium leading-none">Open tasks</p>
      <RadioGroup.Root
        data-slot="board-task-list"
        value={value}
        onValueChange={onValueChange}
        aria-labelledby={`${id}-label`}
        aria-describedby={`${id}-initiative`}
      >
        {tasks.map((task, i) => (
          <React.Fragment key={task.id}>
            {i > 0 && (
              <svg
                data-slot="board-task-rule"
                aria-hidden="true"
                viewBox={`0 0 ${RULE_WIDTH} 10`}
                preserveAspectRatio="none"
              >
                <path d={wavyRulePath(i)} />
              </svg>
            )}
            <RadioGroup.Item data-slot="board-task" value={task.id}>
              <span data-slot="board-task-radio" aria-hidden="true" />
              <span data-slot="board-task-text">
                <span data-slot="board-task-title">{task.title}</span>
                {task.project && <span data-slot="board-task-project">{task.project}</span>}
              </span>
              {task.status === "in_progress" && <span data-slot="board-task-status">In progress</span>}
            </RadioGroup.Item>
          </React.Fragment>
        ))}
      </RadioGroup.Root>
      <p id={`${id}-initiative`} aria-live="polite" className="mt-3 text-sm text-muted-foreground empty:hidden">
        {initiativeName && (
          <>
            Counts toward the initiative <strong className="font-semibold">{initiativeName}</strong>.
          </>
        )}
      </p>
    </div>
  );
};
