FROM node:22-slim AS paket
WORKDIR /oyun
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY . .
RUN node scripts/build.mjs

FROM node:22-slim
WORKDIR /oyun
ENV NODE_ENV=production VDS=1 PORT=3000 DATA_DIR=/veri
COPY --from=paket /oyun/package.json ./
COPY --from=paket /oyun/node_modules/ws ./node_modules/ws
COPY --from=paket /oyun/server ./server
COPY --from=paket /oyun/shared ./shared
COPY --from=paket /oyun/client/public ./client/public
COPY --from=paket /oyun/client/dist ./client/dist
RUN mkdir /veri && chown node:node /veri
USER node
VOLUME /veri
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD ["node", "-e", "fetch('http://127.0.0.1:'+process.env.PORT+'/api/info').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node", "server/index.js"]
