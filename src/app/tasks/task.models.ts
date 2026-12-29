export type TaskStatus = 'NEW' | 'OPEN' | 'IN_PROGRESS' | 'IN_REVIEW' | 'DONE';
export type TaskType = 'TASK' | 'STORY' | 'BUG';
export type TaskPriority = 'HIGHEST' | 'HIGH' | 'MEDIUM' | 'LOW' | 'LOWEST';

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
  type: TaskType;
  priority: TaskPriority;
  storyPoints: number | null;
  labels: string[];
}

export type TaskInput = Pick<
  Task,
  | 'title'
  | 'description'
  | 'status'
  | 'assigneeIds'
  | 'boardIds'
  | 'dueDate'
  | 'type'
  | 'priority'
  | 'storyPoints'
  | 'labels'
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

/** `icon` is a Bootstrap icon, and `css` the suffix of a class in styles.scss. */
interface IconInfo<T> {
  value: T;
  label: string;
  icon: string;
  css: string;
}

export const TYPES: readonly IconInfo<TaskType>[] = [
  { value: 'TASK', label: 'Task', icon: 'bi-check-square-fill', css: 'task' },
  { value: 'STORY', label: 'Story', icon: 'bi-bookmark-fill', css: 'story' },
  { value: 'BUG', label: 'Bug', icon: 'bi-bug-fill', css: 'bug' },
];

/** The most urgent one first. */
export const PRIORITIES: readonly IconInfo<TaskPriority>[] = [
  { value: 'HIGHEST', label: 'Highest', icon: 'bi-chevron-double-up', css: 'high' },
  { value: 'HIGH', label: 'High', icon: 'bi-chevron-up', css: 'high' },
  { value: 'MEDIUM', label: 'Medium', icon: 'bi-dash-lg', css: 'medium' },
  { value: 'LOW', label: 'Low', icon: 'bi-chevron-down', css: 'low' },
  { value: 'LOWEST', label: 'Lowest', icon: 'bi-chevron-double-down', css: 'low' },
];

export function totalPoints(tasks: readonly Task[]): number {
  return tasks.reduce((sum, task) => sum + (task.storyPoints ?? 0), 0);
}

/** Limits of the backend. */
export const MAX_DESCRIPTION = 10_000;
export const MAX_STORY_POINTS = 100;
export const MAX_LABELS = 20;
export const MAX_LABEL = 50;
