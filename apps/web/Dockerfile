FROM node:22.23.4-alpine AS base
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate

# ── Install & Build ──────────────────────────────────────
FROM base AS build
WORKDIR /app
ARG VITE_API_URL
ENV VITE_API_URL=$VITE_API_URL
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY packages/types/ packages/types/
COPY packages/validation/ packages/validation/
COPY apps/web/ apps/web/
RUN pnpm install --frozen-lockfile --public-hoist-pattern=pdfjs-dist
RUN cd packages/types && npx tsc && cd ../validation && npx tsc
RUN pnpm --filter @agencyos/web build
RUN test -n "$(find apps/web/dist/assets -maxdepth 1 -name 'pdf.worker.min-*.mjs' -print -quit)" \
  && ! grep -R -l --include='*.js' 'pdfjs-dist/build/pdf.worker.min.mjs' apps/web/dist/assets

# ── Serve with nginx ──────────────────────────────────────
FROM nginx:alpine AS production
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
