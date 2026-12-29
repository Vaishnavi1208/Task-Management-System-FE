export interface Comment {
  commentId: number;
  content: string;
  authorId: number;
  taskId: number;
  createdAt: string;
  parentCommentId: number | null;
  replies: Comment[];
}

/** Limit of the backend. */
export const MAX_COMMENT = 10_000;
