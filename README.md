# Task-Management-System-FE

TaskFlow, the frontend of the [Task Management System](https://github.com/Vaishnavi1208/Task-Management-System), built with Angular 22 and Bootstrap 5.

## Features

- Sign in, sign up, and manage your own account
- Dashboard with your open and overdue tasks and the progress of active sprints
- Backlog page: plan tasks into sprints by drag and drop, then start, complete or reopen a sprint
- Sprint board with a column per status
- Task details with assignees, due date and threaded comments. `?task=<id>` links to a task
- Search and filters by assignee, status and due date, with paging over all tasks
- Light and dark mode

## Run it locally

You need Node.js 22.22.3+, 24.15+ or 26+, Java 25 and PostgreSQL.

1. Start the backend on port 8080. It must include `POST /auth/login`, the paged `GET /tasks`, `GET /tasks/summary` and `GET /comments?taskId=`:

   ```shell
   cd Task-Management-System/src/main/task-management-system
   ./mvnw quarkus:dev
   ```

2. Start the frontend, then open <http://localhost:4200>:

   ```shell
   npm install
   npm start
   ```

3. Optionally add demo people, sprints, tasks and comments to an empty local database. The script shows the demo password:

   ```shell
   node scripts/seed-demo.mjs
   ```

The development server forwards `/api` to the backend, see `proxy.conf.json`.

## Test and build

```shell
npm test
npm run build
```

For deployment, forward `/api` to the backend with a reverse proxy and serve `index.html` for unknown paths. To call the backend directly instead, set its URL in `src/environments/environment.production.ts` and add the frontend's origin to the backend's `CORS_ORIGINS` variable.

## Structure

- `src/app/core`: API client, session, shared state and filtering
- `src/app/shared`: dialogs and small components used by several pages
- `src/app/features`: one component per page
