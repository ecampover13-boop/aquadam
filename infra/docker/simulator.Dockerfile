FROM node:22-alpine
WORKDIR /app
COPY apps/simulator/src ./src
COPY apps/simulator/package.json ./
# El simulador escribe sus registros CSV en /app/out; no corre como root.
RUN mkdir -p /app/out && chown -R node:node /app
USER node
EXPOSE 4100
CMD ["node", "src/main.mjs"]
