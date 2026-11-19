FROM node:24-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .
RUN npm run build

FROM nginx:alpine

COPY --from=builder /app/dist /usr/share/nginx/html
# Шаблон: при старте контейнера envsubst подставит ${GARAGE_WEB_DOMAIN}
COPY nginx.conf /etc/nginx/templates/default.conf.template

EXPOSE 3000
CMD [ "nginx", "-g", "daemon off;" ]
