export type TaskStatus = 'NEW' | 'OPEN' | 'IN_PROGRESS' | 'IN_REVIEW' | 'DONE';
export type SprintStatus = 'PLANNED' | 'ACTIVE' | 'COMPLETED';

export interface User {
  userId: number;
  username: string;
}

export interface Backlog {
  boardId: number;
  name: string;
}

export interface Sprint {
  sprintId: number;
  name: string;
  goal: string | null;
  startDate: string | null;
  endDate: string | null;
  status: SprintStatus;
}

export type SprintInput = Omit<Sprint, 'sprintId'>;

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

export interface Comment {
  commentId: number;
  content: string;
  authorId: number;
  taskId: number;
  createdAt: string;
  parentCommentId: number | null;
  replies: Comment[];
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

/** Limits of the backend. MAX_TEXT is for names, titles and goals. */
export const MAX_TEXT = 255;
export const MAX_DESCRIPTION = 10_000;
export const MAX_COMMENT = 10_000;
