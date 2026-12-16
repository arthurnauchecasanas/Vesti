# VESTY website + AI API in one container.
#   docker build -t vesti . && docker run -p 8787:8787 -e ANTHROPIC_API_KEY=sk-ant-... vesti
FROM node:22-slim
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm install
COPY . .
RUN npx vite build
ENV PORT=8787
EXPOSE 8787
CMD ["npm", "start"]
