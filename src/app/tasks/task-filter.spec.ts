import { NO_FILTER, isFiltering, isOverdue, matches } from './task-filter';
import { Task } from './task.models';

const now = new Date('2026-06-15T12:00:00');

function task(changes: Partial<Task> = {}): Task {
  return {
    taskId: 7,
    title: 'Fix the login page',
    description: 'Users see an error',
    status: 'OPEN',
    creatorId: 1,
    assigneeIds: [1, 2],
    boardIds: [1],
    createdAt: '2026-06-01T09:00:00',
    dueDate: null,
    ...changes,
  };
}

describe('task filter', () => {
  it('searches key, title and description without regard to case', () => {
    for (const text of ['#7', 'LOGIN', ' error ']) {
      expect(matches(task(), { ...NO_FILTER, text }, now)).toBe(true);
    }
    expect(matches(task(), { ...NO_FILTER, text: 'signup' }, now)).toBe(false);
    expect(matches(task({ title: null, description: null }), { ...NO_FILTER, text: 'x' })).toBe(
      false,
    );
  });

  it('filters by assignee and status', () => {
    expect(matches(task(), { ...NO_FILTER, assignee: 2 }, now)).toBe(true);
    expect(matches(task(), { ...NO_FILTER, assignee: 3 }, now)).toBe(false);
    expect(matches(task(), { ...NO_FILTER, assignee: 'none' }, now)).toBe(false);
    expect(matches(task({ assigneeIds: [] }), { ...NO_FILTER, assignee: 'none' }, now)).toBe(true);
    expect(matches(task(), { ...NO_FILTER, status: 'DONE' }, now)).toBe(false);
  });

  it('filters by due date', () => {
    const yesterday = task({ dueDate: '2026-06-14T23:59:59' });
    const today = task({ dueDate: '2026-06-15T23:59:59' });
    const nextMonth = task({ dueDate: '2026-07-15T23:59:59' });
    const overdue = { ...NO_FILTER, due: 'overdue' as const };
    const week = { ...NO_FILTER, due: 'week' as const };

    expect([yesterday, today, nextMonth].map((t) => matches(t, overdue, now))).toEqual([
      true,
      false,
      false,
    ]);
    expect([yesterday, today, nextMonth].map((t) => matches(t, week, now))).toEqual([
      false,
      true,
      false,
    ]);
    expect(matches(task(), { ...NO_FILTER, due: 'none' }, now)).toBe(true);
  });

  it('never counts a finished task as overdue', () => {
    expect(isOverdue(task({ dueDate: '2026-06-14T23:59:59', status: 'DONE' }), now)).toBe(false);
  });

  it('ignores blank text when deciding whether a filter is set', () => {
    expect(isFiltering({ ...NO_FILTER, text: '  ' })).toBe(false);
    expect(isFiltering({ ...NO_FILTER, assignee: 'none' })).toBe(true);
  });
});
