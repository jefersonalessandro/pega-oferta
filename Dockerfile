FROM node:22-alpine
WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm install

# Servico do WhatsApp (QR code) roda no mesmo container
COPY servicos/whatsapp/package.json servicos/whatsapp/package-lock.json* ./servicos/whatsapp/
RUN cd servicos/whatsapp && npm install

COPY . .
RUN npm run build

ENV NODE_ENV=production
# Dentro do container o painel escuta em todas as interfaces, para o proxy (Easypanel/Traefik) alcancar.
ENV PEGA_HOST=0.0.0.0
# Sessao do WhatsApp dentro de /app/dados: com o volume, nao precisa ler o QR de novo a cada deploy.
ENV WHATSAPP_DADOS_DIR=/app/dados/whatsapp
EXPOSE 3000
# Painel + WhatsApp + coletor 20s (o piloto automatico roda dentro do painel)
CMD ["npm", "run", "tudo"]
