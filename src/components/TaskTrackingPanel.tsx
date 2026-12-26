import React, { useMemo, useRef, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getNeighborId, useNextFocus } from "@/hooks/useNextFocus";
import { useTimeTracking } from "@/hooks/useTimeTracking";
import { parseTaskChecklist, toggleDescriptionChecklistItem } from "@/utils/checklistUtils";

interface TodoRowProps {
  id: string;
  text: string;
  checked: boolean;
  onToggle: () => void;
  onDelete?: () => void;
}

const TodoRow: React.FC<TodoRowProps> = ({ id, text, checked, onToggle, onDelete }) => (
  <li data-slot="ruled-row">
    <label htmlFor={id} data-slot="todo-label" data-checked={checked ? "" : undefined}>
      <Checkbox
        id={id}
        checked={checked}
        onCheckedChange={onToggle}
        className="size-[22px] rounded-[6px] border-2 border-border data-[state=checked]:border-(--trail-moss-deep) data-[state=checked]:bg-(--trail-moss-deep)"
      />
      <span>{text}</span>
    </label>
    {onDelete && (
      <Button type="button" variant="ghost" size="icon" className="size-11" aria-label={`Delete ${text}`} onClick={onDelete}>
        <Trash2 aria-hidden="true" />
      </Button>
    )}
  </li>
);

/**
 * The to-do list, and the checklists in today's tasks. To-dos are saved through
 * the data service; a checklist lives in its task's description. Styled in
 * `src/styles/todo.css`.
 */
export const TaskTrackingPanel: React.FC = () => {
  const {
    todoItems,
    addTodoItem,
    toggleTodoItem,
    deleteTodoItem,
    clearCompletedTodos,
    tasks,
    isDayStarted,
    updateTask,
  } = useTimeTracking();
  const [text, setText] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const focusNext = useNextFocus();

  const open = todoItems.filter((item) => !item.completed);
  const done = todoItems.filter((item) => item.completed);
  const checklists = useMemo(
    () =>
      isDayStarted
        ? tasks
            .map((task) => ({ task, entries: parseTaskChecklist(task.description ?? "") }))
            .filter(({ entries }) => entries.length > 0)
        : [],
    [isDayStarted, tasks]
  );

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (text.trim()) addTodoItem(text.trim());
    setText("");
    inputRef.current?.focus();
  };

  const renderTodos = (items: typeof todoItems) => (
    <ul data-slot="ruled-list">
      {items.map((item, index) => (
        <TodoRow
          key={item.id}
          id={`todo-${item.id}`}
          text={item.text}
          checked={item.completed}
          onToggle={() => {
            toggleTodoItem(item.id);
            // It moves to the other list.
            focusNext(`todo-${item.id}`);
          }}
          onDelete={() => {
            deleteTodoItem(item.id);
            const neighbor = getNeighborId(items, index);
            focusNext(neighbor ? `todo-${neighbor}` : "todo-panel");
          }}
        />
      ))}
    </ul>
  );

  return (
    <div id="todo-panel" data-slot="todo-panel" role="group" aria-label="To-dos" tabIndex={-1}>
      <form data-slot="todo-add" onSubmit={add} noValidate>
        <div>
          <Label htmlFor="new-todo">New to-do</Label>
          <Input
            id="new-todo"
            ref={inputRef}
            type="text"
            autoComplete="off"
            className="h-11"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </div>
        <Button type="submit" className="h-11 px-4" onMouseDown={(e) => e.preventDefault()}>
          <Plus aria-hidden="true" />
          Add
        </Button>
      </form>

      {open.length > 0 && (
        <section aria-label="To do">{renderTodos(open)}</section>
      )}
      {todoItems.length === 0 && checklists.length === 0 && (
        <p data-slot="todo-empty">Nothing to do yet. Checklists in today’s tasks show up here too.</p>
      )}

      {done.length > 0 && (
        <section aria-labelledby="todo-done">
          <div data-slot="todo-heading">
            <h3 id="todo-done">Done, {done.length}</h3>
            <button
              type="button"
              data-slot="entity-field-link"
              onClick={() => {
                clearCompletedTodos();
                focusNext("todo-panel");
              }}
            >
              Clear done
            </button>
          </div>
          {renderTodos(done)}
        </section>
      )}

      {checklists.map(({ task, entries }) => (
        <section key={task.id} aria-labelledby={`todo-task-${task.id}`}>
          <div data-slot="todo-heading">
            <h3 id={`todo-task-${task.id}`}>Checklist in {task.title}</h3>
          </div>
          <ul data-slot="ruled-list">
            {entries.map((entry) => (
              <TodoRow
                key={entry.lineIndex}
                id={`todo-${task.id}-${entry.lineIndex}`}
                text={entry.text}
                checked={entry.completed}
                onToggle={() =>
                  updateTask(task.id, {
                    description: toggleDescriptionChecklistItem(task.description ?? "", entry.lineIndex),
                  })
                }
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
};
