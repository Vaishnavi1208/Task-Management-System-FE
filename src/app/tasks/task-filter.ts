import { addDays, isoDate } from '../common/dates';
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

export function isOverdue(task: Task, today = isoDate(new Date())): boolean {
  return !!task.dueDate && task.status !== 'DONE' && task.dueDate < today;
}

export function matches(task: Task, filter: TaskFilter, today = isoDate(new Date())): boolean {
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
      return isOverdue(task, today);
    case 'week':
      return !!task.dueDate && task.dueDate >= today && task.dueDate <= addDays(today, 7);
    case 'none':
      return !task.dueDate;
    default:
      return true;
  }
}
