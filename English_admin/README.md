# English_admin

The web app admins use: the question bank, the AI question writer, the user list and their own
account. Angular 22. It needs [English_backend](../English_backend/README.md) running.

```bash
npm ci
npm start        # http://localhost:4300, forwards /api to http://localhost:3000
npm test
npm run lint
npm run build    # into dist/english-admin/browser
```

**Login:** uses `/api/admin/auth`. Only admins can log in, and there is no sign-up. Create the first
admin with `npm run seed:admin` in `English_backend`.

**Docker:** `docker build -t english-admin .` gives an nginx image on port 8080 that serves the app
and forwards `/api` to `BACKEND_URL` (default `http://backend:3000`). Settings are in
[nginx.conf.template](nginx.conf.template).
