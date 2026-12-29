import { NO_FILTER, isFiltering, isOverdue, matches } from './task-filter';
import { Task } from './task.models';

const today = '2026-06-15';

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
    type: 'TASK',
    priority: 'MEDIUM',
    storyPoints: null,
    labels: [],
    ...changes,
  };
}

describe('task filter', () => {
  it('searches key, title and description without regard to case', () => {
    for (const text of ['#7', 'LOGIN', ' error ']) {
      expect(matches(task(), { ...NO_FILTER, text }, today)).toBe(true);
    }
    expect(matches(task(), { ...NO_FILTER, text: 'signup' }, today)).toBe(false);
    expect(matches(task({ title: null, description: null }), { ...NO_FILTER, text: 'x' })).toBe(
      false,
    );
  });

  it('filters by assignee and status', () => {
    expect(matches(task(), { ...NO_FILTER, assignee: 2 }, today)).toBe(true);
    expect(matches(task(), { ...NO_FILTER, assignee: 3 }, today)).toBe(false);
    expect(matches(task(), { ...NO_FILTER, assignee: 'none' }, today)).toBe(false);
    expect(matches(task({ assigneeIds: [] }), { ...NO_FILTER, assignee: 'none' }, today)).toBe(
      true,
    );
    expect(matches(task(), { ...NO_FILTER, status: 'DONE' }, today)).toBe(false);
  });

  it('filters by type, priority and label', () => {
    const bug = task({ type: 'BUG', priority: 'HIGH', labels: ['ui', 'api'] });
    for (const filter of [
      { type: 'BUG' as const },
      { priority: 'HIGH' as const },
      { label: 'api' },
    ]) {
      expect(isFiltering({ ...NO_FILTER, ...filter })).toBe(true);
      expect(matches(bug, { ...NO_FILTER, ...filter }, today)).toBe(true);
      expect(matches(task(), { ...NO_FILTER, ...filter }, today)).toBe(false);
    }
    expect(matches(bug, { ...NO_FILTER, label: 'ap' }, today)).toBe(false);
  });

  it('filters by due date', () => {
    const yesterday = task({ dueDate: '2026-06-14' });
    const dueToday = task({ dueDate: '2026-06-15' });
    const nextMonth = task({ dueDate: '2026-07-15' });
    const overdue = { ...NO_FILTER, due: 'overdue' as const };
    const week = { ...NO_FILTER, due: 'week' as const };

    expect([yesterday, dueToday, nextMonth].map((t) => matches(t, overdue, today))).toEqual([
      true,
      false,
      false,
    ]);
    expect([yesterday, dueToday, nextMonth].map((t) => matches(t, week, today))).toEqual([
      false,
      true,
      false,
    ]);
    expect(matches(task(), { ...NO_FILTER, due: 'none' }, today)).toBe(true);
  });

  it('never counts a finished task as overdue', () => {
    expect(isOverdue(task({ dueDate: '2026-06-14', status: 'DONE' }), today)).toBe(false);
  });

  it('ignores blank text when deciding whether a filter is set', () => {
    expect(isFiltering({ ...NO_FILTER, text: '  ' })).toBe(false);
    expect(isFiltering({ ...NO_FILTER, assignee: 'none' })).toBe(true);
  });
});
