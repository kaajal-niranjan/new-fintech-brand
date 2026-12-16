FROM node:24-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM nginx:alpine AS runtime

# Where nginx forwards /api requests. Point this at the backend service
# (new-fintech_backend) when running with docker compose or on a platform.
ENV BACKEND_URL=http://localhost:4000

COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80
