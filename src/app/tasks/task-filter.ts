import { Task, TaskStatus } from './task.models';

export type DueFilter = '' | 'overdue' | 'week' | 'none';

export interface TaskFilter {
  text: string;
  /** A user id, or 'none' for unassigned tasks. */
  assignee: number | 'none' | null;
  status: TaskStatus | null;
  due: DueFilter;
}

export const NO_FILTER: TaskFilter = { text: '', assignee: null, status: null, due: '' };

export function isFiltering(filter: TaskFilter): boolean {
  return !!filter.text.trim() || filter.assignee !== null || !!filter.status || !!filter.due;
}

export function isOverdue(task: Task, now = new Date()): boolean {
  return !!task.dueDate && task.status !== 'DONE' && new Date(task.dueDate) < now;
}

export function matches(task: Task, filter: TaskFilter, now = new Date()): boolean {
  const text = filter.text.trim().toLowerCase();
  if (text) {
    const haystack = `#${task.taskId} ${task.title ?? ''} ${task.description ?? ''}`.toLowerCase();
    if (!haystack.includes(text)) {
      return false;
    }
  }
  if (filter.assignee === 'none' && task.assigneeIds.length > 0) {
    return false;
  }
  if (typeof filter.assignee === 'number' && !task.assigneeIds.includes(filter.assignee)) {
    return false;
  }
  if (filter.status && task.status !== filter.status) {
    return false;
  }
  switch (filter.due) {
    case 'overdue':
      return isOverdue(task, now);
    case 'week': {
      if (!task.dueDate) {
        return false;
      }
      const due = new Date(task.dueDate);
      const weekAhead = new Date(now);
      weekAhead.setDate(weekAhead.getDate() + 7);
      return due >= now && due <= weekAhead;
    }
    case 'none':
      return !task.dueDate;
    default:
      return true;
  }
}
