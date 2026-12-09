# Ảnh Docker của ứng dụng: build Next.js (standalone) + gói các lệnh quản trị (migrate, tạo QTHT, dữ liệu mẫu).
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN BUILD_STANDALONE=1 npm run build \
 && npx esbuild scripts/migrate.ts scripts/tao-qtht.ts scripts/du-lieu-mau.ts --bundle --platform=node --target=node20 \
      --format=cjs --outdir=dist-scripts --external:@node-rs/argon2 --tsconfig=tsconfig.json

FROM node:22-alpine AS chay
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
RUN addgroup -S app && adduser -S app -G app
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
COPY --from=build /app/dist-scripts ./scripts
COPY --from=build /app/db ./db
COPY docker-entrypoint.sh ./
RUN rm -f .env && chmod +x docker-entrypoint.sh
USER app
EXPOSE 3000
ENTRYPOINT ["./docker-entrypoint.sh"]
