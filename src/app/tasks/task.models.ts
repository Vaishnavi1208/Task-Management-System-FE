export type TaskStatus = 'NEW' | 'OPEN' | 'IN_PROGRESS' | 'IN_REVIEW' | 'DONE';

export interface Task {
  taskId: number;
  title: string | null;
  description: string | null;
  status: TaskStatus;
  creatorId: number;
  assigneeIds: number[];
  /** Backlogs and sprints share one id space: a task can be on both kinds of board. */
  boardIds: number[];
  createdAt: string;
  /** A day as YYYY-MM-DD. */
  dueDate: string | null;
}

export type TaskInput = Pick<
  Task,
  'title' | 'description' | 'status' | 'assigneeIds' | 'boardIds' | 'dueDate'
>;

/** One page of a longer list. */
export interface TaskPage {
  data: Task[];
  page: number;
  size: number;
  /** Tasks on all pages together. */
  total: number;
}

/** Numbers of all tasks. Statuses and boards without tasks are missing. */
export interface TaskSummary {
  byStatus: Partial<Record<TaskStatus, number>>;
  byBoard: Partial<Record<number, number>>;
}

export interface StatusInfo {
  value: TaskStatus;
  label: string;
  /** Suffix of the `status-*` class in styles.scss. */
  css: string;
}

export const STATUSES: readonly StatusInfo[] = [
  { value: 'NEW', label: 'New', css: 'new' },
  { value: 'OPEN', label: 'Open', css: 'open' },
  { value: 'IN_PROGRESS', label: 'In progress', css: 'progress' },
  { value: 'IN_REVIEW', label: 'In review', css: 'review' },
  { value: 'DONE', label: 'Done', css: 'done' },
];

/** Limit of the backend. */
export const MAX_DESCRIPTION = 10_000;
