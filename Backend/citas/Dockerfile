# CitasMed - MS2 Citas
# Se construye desde la carpeta Backend (contexto común a todos los servicios):
#   docker build -f citas/Dockerfile -t citasmed-citas .
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production

# Manifiestos de todos los workspaces (npm ci los necesita para leer el package-lock)
COPY package.json package-lock.json ./
COPY compartido/package.json compartido/
COPY usuarios/package.json usuarios/
COPY citas/package.json citas/
COPY notificaciones/package.json notificaciones/
COPY gateway/package.json gateway/
RUN npm ci --omit=dev --workspace=@citasmed/citas --include-workspace-root=false && npm cache clean --force

COPY compartido/*.js compartido/
COPY citas/src citas/src

USER node
EXPOSE 4002
CMD ["node", "citas/src/server.js"]
