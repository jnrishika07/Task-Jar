# TaskJar: Student Task Management System

Built with EJS, Node.js, Express.js and MongoDB.

## Run it
1. Install Node.js 18+ and MongoDB Community Server (and start MongoDB).
2. In this folder: `npm install`
3. `npm start`, then open http://localhost:3000

Optional environment variables: `MONGO_URI` (for MongoDB Atlas), `SESSION_SECRET`, `PORT`.
Without `SESSION_SECRET`, restarting the server logs everyone out.

## Modules
1. Authentication: register, login, logout, bcrypt hashing, sessions stored in MongoDB.
2. Dashboard: total, pending, in-progress, completed, upcoming tasks.
3. Task management: create, view, edit, delete (title, description, category, due date, priority).
4. Status: Pending, In Progress, Completed, with progress percentage.
5. Search by title; filter by category, priority, status.

Every task query includes the logged-in user's id, so students only see their own tasks.

## Files
- `app.js`: server and routes
- `models.js`: User and Task schemas
- `views/`: EJS pages
- `public/`: styles and confetti
