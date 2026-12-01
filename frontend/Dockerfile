# Multi-stage Dockerfile for React 19 Static SPA (CMP-001 & CMP-008)

# Stage 1: Build (Node 26 LTS per Constitution Technical Stack)
FROM node:26-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

# Stage 2: Serve via unprivileged non-root Nginx Alpine static web server (MED-12)
FROM nginxinc/nginx-unprivileged:1.27-alpine AS runner

COPY --from=builder --chown=101:101 /app/dist /usr/share/nginx/html
COPY --chown=101:101 nginx.conf /etc/nginx/conf.d/default.conf

USER 101
EXPOSE 8080

CMD ["nginx", "-g", "daemon off;"]
