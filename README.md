# RemindMe+ (React + MongoDB)

This app now uses:
- React (Vite) frontend
- Express + MongoDB backend

## Setup

1. Create `.env` from `.env.example`.
2. Set `MONGODB_URI` to your MongoDB connection string.
3. Install dependencies:

```bash
npm install
```

## Run

Frontend:

```bash
npm run dev
```

Backend API:

```bash
npm run server
```

Default URLs:
- Frontend: `http://localhost:5173`
- API: `http://localhost:5000/api`

## API Endpoints

- `GET /api/health`
- `GET /api/groups`
- `POST /api/groups`
- `POST /api/groups/login`
- `GET /api/tasks?group=<groupName>`
- `POST /api/tasks`
- `POST /api/tasks/import`
- `PATCH /api/tasks/:id/toggle`
- `DELETE /api/tasks/:id`
- `DELETE /api/tasks?group=<groupName>`
