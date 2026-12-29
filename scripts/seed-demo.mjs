// Fills a local development database with demo data, through the backend's API.
// Usage: node scripts/seed-demo.mjs [api url]
// Existing backlogs are kept and used. Nothing is added when there already are tasks.
const api = process.argv[2] ?? 'http://localhost:8080';
const password = process.env.DEMO_PASSWORD ?? 'demo-pass-123';
const tokens = {};
const ids = {};

if (!['localhost', '127.0.0.1'].includes(new URL(api).hostname)) {
  throw new Error('Demo users have a public password, so only a local backend can be seeded.');
}

async function call(method, path, body, username) {
  const response = await fetch(api + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(username && { Authorization: `Bearer ${tokens[username]}` }),
    },
    body: body && JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok && !(path === '/users' && response.status === 409)) {
    throw new Error(`${method} ${path}: ${response.status} ${text}`);
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** A date relative to today, as YYYY-MM-DD in local time. */
function day(offset) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, '0'))
    .join('-');
}

for (const username of ['asha', 'ravi', 'meera', 'kiran']) {
  await call('POST', '/users', { username, password });
  const session = await call('POST', '/auth/login', { username, password });
  tokens[username] = session.token;
  ids[username] = session.user.userId;
}
if ((await call('GET', '/tasks?size=1', undefined, 'asha')).total > 0) {
  console.log('There already are tasks, so nothing was added.');
  process.exit(0);
}

const getBacklogs = async () => (await call('GET', '/backlogs', undefined, 'asha')).data;
let backlogs = await getBacklogs();
if (backlogs.length === 0) {
  await call('POST', '/backlogs', { name: 'Web shop' }, 'asha');
  backlogs = await getBacklogs();
}
backlogs.sort((a, b) => a.boardId - b.boardId);
const main = backlogs[0].boardId;
const other = backlogs.at(-1).boardId;

const sprint = async (name, goal, start, end, status) =>
  (
    await call(
      'POST',
      '/sprints',
      { name, goal, startDate: day(start), endDate: day(end), status },
      'asha',
    )
  ).sprintId;
const past = await sprint('Sprint 1', 'Set up the shop basics', -22, -9, 'COMPLETED');
const active = await sprint('Sprint 2', 'Ship the new checkout', -8, 6, 'ACTIVE');
const next = await sprint('Sprint 3', 'Improve product search', 7, 20, 'PLANNED');

// title, description, status, creator, assignees, boards, due in days
const tasks = [
  [
    'Set up the product catalogue',
    'Categories, prices and stock.',
    'DONE',
    'asha',
    ['ravi'],
    [main, past],
    -12,
  ],
  ['Design the home page', null, 'DONE', 'meera', ['meera'], [main, past], -10],
  [
    'Design the checkout page',
    'Desktop and phone layouts.',
    'DONE',
    'asha',
    ['meera'],
    [main, active],
    -3,
  ],
  [
    'Card payment fails on Safari',
    'The payment sheet never opens.',
    'IN_PROGRESS',
    'ravi',
    ['asha', 'ravi'],
    [main, active],
    -1,
  ],
  [
    'Review the address form',
    'Check the labels and error messages.',
    'IN_REVIEW',
    'meera',
    ['kiran'],
    [main, active],
    2,
  ],
  [
    'Send an order confirmation email',
    'Include the items and the delivery date.',
    'OPEN',
    'asha',
    ['asha'],
    [main, active],
    4,
  ],
  ['Show delivery costs before payment', null, 'NEW', 'kiran', [], [main, active], null],
  [
    'Suggest products while typing',
    'Show five matches at most.',
    'NEW',
    'ravi',
    ['ravi'],
    [main, next],
    14,
  ],
  ['Filter products by size and colour', null, 'NEW', 'asha', [], [main, next], null],
  ['Support gift cards', 'Customers ask for this every month.', 'NEW', 'kiran', [], [main], null],
  ['Translate the shop into Marathi', null, 'NEW', 'asha', ['meera'], [main], 45],
  ['Write the returns policy', null, 'OPEN', 'meera', ['asha'], [other], 10],
  ['Compare delivery partners', 'Price, coverage and tracking.', 'NEW', 'ravi', [], [other], null],
];
// title: type, priority, story points, labels
const details = {
  'Set up the product catalogue': ['STORY', 'HIGH', 8, ['catalogue']],
  'Design the home page': ['STORY', 'MEDIUM', 5, ['design']],
  'Design the checkout page': ['STORY', 'HIGH', 5, ['design', 'checkout']],
  'Card payment fails on Safari': ['BUG', 'HIGHEST', 3, ['checkout', 'payments']],
  'Review the address form': ['TASK', 'MEDIUM', 2, ['checkout', 'design']],
  'Send an order confirmation email': ['STORY', 'HIGH', 3, ['email']],
  'Show delivery costs before payment': ['STORY', 'MEDIUM', null, ['checkout', 'delivery']],
  'Suggest products while typing': ['STORY', 'MEDIUM', 5, ['search']],
  'Filter products by size and colour': ['STORY', 'LOW', null, ['search', 'catalogue']],
  'Support gift cards': ['STORY', 'LOW', null, ['payments']],
  'Translate the shop into Marathi': ['TASK', 'LOWEST', null, []],
  'Write the returns policy': ['TASK', 'HIGH', 1, ['delivery']],
  'Compare delivery partners': ['TASK', 'MEDIUM', 2, ['delivery']],
};
const taskIds = {};
for (const [title, description, status, creator, assignees, boardIds, due] of tasks) {
  const [type, priority, storyPoints, labels] = details[title];
  const task = {
    type,
    priority,
    storyPoints,
    labels,
    title,
    description,
    status,
    assigneeIds: assignees.map((name) => ids[name]),
    boardIds: [...new Set(boardIds)],
    dueDate: due === null ? null : day(due),
  };
  taskIds[title] = (await call('POST', '/tasks', task, creator)).taskId;
}

const comment = async (author, title, content, parentCommentId) =>
  (await call('POST', '/comments', { taskId: taskIds[title], content, parentCommentId }, author))
    .commentId;
const safari = 'Card payment fails on Safari';
const question = await comment('asha', safari, 'Does this happen on phones too?');
const answer = await comment('ravi', safari, 'Yes, on every iPhone I tried.', question);
await comment('asha', safari, 'Thanks, then I will start there.', answer);
await comment('kiran', safari, 'Two customers reported it today.');
await comment(
  'meera',
  'Review the address form',
  'The postcode error is hard to read in dark mode.',
);
await comment('asha', 'Send an order confirmation email', 'The text is ready for review.');

console.log(`Added 4 people, 3 sprints, ${tasks.length} tasks and 6 comments.`);
console.log(`Sign in as ${Object.keys(ids).join(', ')} with the password ${password}`);
