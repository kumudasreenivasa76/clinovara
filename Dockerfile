# Base images come from the ECR Public mirror of Docker Official Images (Docker Hub rate-limits shared builders).
# One container serves the API and the built frontend. Mount a volume at /data to keep clinic data.
FROM public.ecr.aws/docker/library/node:22-alpine AS build
WORKDIR /app
COPY frontend/package*.json frontend/
RUN npm ci --prefix frontend
COPY frontend frontend
RUN npm run build --prefix frontend

FROM public.ecr.aws/docker/library/node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=4200 CLINOVARA_DATA_DIR=/data
COPY backend/package*.json backend/
RUN npm ci --omit=dev --prefix backend
COPY backend backend
COPY --from=build /app/frontend/dist frontend/dist
# Persistent data: mount a volume at /data (Railway volume, Render disk, or docker run -v). Railway rejects the VOLUME keyword.
EXPOSE 4200
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://localhost:4200/api/health || exit 1
CMD ["node", "backend/src/server.js"]
