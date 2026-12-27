# English_learner

The web app learners use: sign up, dashboard, speaking and listening practice, the voice test, mic
check and profile. Angular 22. It needs [English_backend](../English_backend/README.md) running.

```bash
npm ci
npm start        # http://localhost:4200, forwards /api to http://localhost:3000
npm test
npm run lint
npm run build    # into dist/english-learner/browser
```

**Login:** uses `/api/auth`. Any account can log in, admins included.

**Docker:** `docker build -t english-learner .` gives an nginx image on port 8080 that serves the app
and forwards `/api` to `BACKEND_URL` (default `http://backend:3000`). Settings are in
[nginx.conf.template](nginx.conf.template).
