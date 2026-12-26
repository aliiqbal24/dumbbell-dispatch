FROM node:24-alpine
WORKDIR /dispatch
COPY --chown=node:node server.cjs ./
COPY --chown=node:node public/ ./public/
ENV HOST=0.0.0.0 PORT=47136
USER node
EXPOSE 47136
CMD ["node","server.cjs"]
