import {
  createContext,
  useContext,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type RefObject,
} from 'react';
import type { VisualTasksProps } from '@ayunis/visual-answers';

interface TaskScope {
  readonly total: number;
  readonly done: number;
  readonly onTicked: (ticked: boolean) => void;
  /** Where a button finds the checklist it reports. */
  readonly element: RefObject<HTMLDivElement | null>;
}

const TaskScopeContext = createContext<TaskScope | null>(null);

/**
 * The frame of a visual whose progress bar and buttons follow its checklist.
 * Ticks live here and in the items, so they last as long as the answer is
 * on screen and reset on reload.
 */
export function TaskFrame({
  tasks = 0,
  tasksDone = 0,
  ...props
}: Readonly<VisualTasksProps & ComponentProps<'div'>>) {
  const element = useRef<HTMLDivElement>(null);
  const [change, setChange] = useState(0);
  const scope = useMemo<TaskScope>(
    () => ({
      total: tasks,
      done: tasksDone + change,
      onTicked: (ticked) => setChange((count) => count + (ticked ? 1 : -1)),
      element,
    }),
    [tasks, tasksDone, change],
  );
  return (
    <TaskScopeContext.Provider value={scope}>
      <div {...props} ref={element} />
    </TaskScopeContext.Provider>
  );
}

export function useTaskScope(): TaskScope | null {
  return useContext(TaskScopeContext);
}
