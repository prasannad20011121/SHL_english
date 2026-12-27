# syntax=docker/dockerfile:1

# ---- Build: compile the Angular app --------------------------------------------------------------
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# ---- Runtime: nginx serves the learner app and forwards /api to the backend ---------------------
FROM nginxinc/nginx-unprivileged:stable-alpine
# Where /api requests go. Change it when the backend runs somewhere else.
ENV BACKEND_URL=http://backend:3000
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist/english-learner/browser /usr/share/nginx/html
EXPOSE 8080
