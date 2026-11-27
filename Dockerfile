FROM node:22-alpine
WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm install

COPY servicos/whatsapp/package.json servicos/whatsapp/package-lock.json* ./servicos/whatsapp/
RUN cd servicos/whatsapp && npm install

COPY . .
RUN npm run build

ENV NODE_ENV=production
EXPOSE 3000
CMD ["npm", "run", "tudo"]
