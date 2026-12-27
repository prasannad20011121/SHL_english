# English_backend

The API for both web apps: accounts, the question bank, practice and scoring, recordings and the AI
question writer. Express 5, TypeScript, MongoDB.

```bash
npm ci
cp .env.example .env     # then edit values if needed
npm run seed:questions   # loads seed/questions/*.json (safe to run again)
npm run seed:admin       # creates the admin from ADMIN_* in .env
npm start                # http://localhost:3000/api, restarted by nodemon when code or .env changes
npm test
npm run lint
npm run build            # into dist
```

**In production,** nodemon is not installed: run `npm run build`, then `npm run start:prod`. The Docker
image already does this.

**Two logins:** learners use `/api/auth` (cookie `rt`) and admins use `/api/admin/auth` (cookie
`rt_admin`). Sessions belong to one app and do not work in the other.

**Settings** are listed in [.env.example](.env.example) and explained in the
[main README](../README.md#configuration).

**Docker:** `docker build -t english-backend .` gives an image that listens on port 3000. It needs at
least `MONGO_URI`, `JWT_ACCESS_SECRET`, `LEARNER_APP_URL` and `ADMIN_APP_URL`.
