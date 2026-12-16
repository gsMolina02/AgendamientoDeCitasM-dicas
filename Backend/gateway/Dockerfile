# CitasMed - API Gateway
# Se construye desde la carpeta Backend (contexto común a todos los servicios):
#   docker build -f gateway/Dockerfile -t citasmed-gateway .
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
RUN npm ci --omit=dev --workspace=@citasmed/gateway --include-workspace-root=false && npm cache clean --force

COPY compartido/*.js compartido/
COPY gateway/src gateway/src

USER node
EXPOSE 4000
CMD ["node", "gateway/src/server.js"]
