# Builds the web app and serves it with nginx, which also passes /auth, /rest,
# and /functions on to the Supabase containers. Build from the repository root;
# compose.yaml does this.
FROM node:22.23.4-alpine AS build
WORKDIR /app
# Corepack installs the pnpm version named in package.json.
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
RUN pnpm install --frozen-lockfile
COPY index.html vite.config.ts postcss.config.js components.json tsconfig*.json ./
COPY public ./public
COPY src ./src
# Vite writes these into the bundle, so changing them needs a rebuild.
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_ANON_KEY
RUN test -n "$VITE_SUPABASE_URL" && test -n "$VITE_SUPABASE_ANON_KEY"
RUN pnpm build
# Reuse the hosted site's security headers, so there is one copy to maintain.
RUN sed -nE "s/^  ([A-Za-z-]+): (.*)$/add_header \1 \"\2\" always;/p" public/_headers > security-headers.conf \
  && grep -q Content-Security-Policy security-headers.conf

FROM nginxinc/nginx-unprivileged:1.30.6-alpine
COPY --from=build /app/security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY self-host/nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html
