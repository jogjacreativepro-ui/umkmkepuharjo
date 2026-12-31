FROM node:22-bookworm-slim AS base
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

FROM base AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM base AS prisma-cli
WORKDIR /opt/prisma-cli
RUN npm init -y >/dev/null 2>&1 \
  && npm install --no-audit --no-fund prisma@6.19.3 \
  && npm cache clean --force

FROM base AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
ENV NEXT_STANDALONE=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .

ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ARG NEXT_PUBLIC_STORE_URL=https://umkmkepuharjo.my.id
ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL
ENV NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY
ENV NEXT_PUBLIC_STORE_URL=$NEXT_PUBLIC_STORE_URL

RUN npx prisma generate
RUN npm run build

FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME="0.0.0.0"
ENV PORT=3000
ENV PATH="/opt/prisma-cli/node_modules/.bin:${PATH}"

COPY --from=prisma-cli /opt/prisma-cli /opt/prisma-cli
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
COPY --from=builder /app/generated/prisma ./generated/prisma
COPY --from=builder /app/certificates ./certificates
COPY --from=builder /app/prisma ./prisma
RUN mkdir -p /app/node_modules/.bin \
  && ln -s /opt/prisma-cli/node_modules/prisma/build/index.js /app/node_modules/.bin/prisma

EXPOSE 3000

CMD ["node", "server.js"]
