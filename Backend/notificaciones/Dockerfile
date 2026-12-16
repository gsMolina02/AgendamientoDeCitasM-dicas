# CitasMed - MS3 Notificaciones
# Se construye desde la carpeta Backend (contexto común a todos los servicios):
#   docker build -f notificaciones/Dockerfile -t citasmed-notificaciones .
# Imagen base. El CI usa el espejo public.ecr.aws/docker/library/node:22-alpine para no
# depender del límite de descargas de Docker Hub.
ARG IMAGEN_NODE=node:22-alpine
FROM ${IMAGEN_NODE}
WORKDIR /app
ENV NODE_ENV=production

# Manifiestos de todos los workspaces (npm ci los necesita para leer el package-lock)
COPY package.json package-lock.json ./
COPY compartido/package.json compartido/
COPY usuarios/package.json usuarios/
COPY citas/package.json citas/
COPY notificaciones/package.json notificaciones/
COPY gateway/package.json gateway/
RUN npm ci --omit=dev --workspace=@citasmed/notificaciones --include-workspace-root=false && npm cache clean --force

COPY compartido/*.js compartido/
COPY notificaciones/src notificaciones/src

USER node
EXPOSE 4003
CMD ["node", "notificaciones/src/server.js"]
