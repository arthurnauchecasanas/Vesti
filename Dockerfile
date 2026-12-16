# VESTY website in a container (data and AI live on Supabase).
#   docker build -t vesti --build-arg VITE_SUPABASE_URL=... --build-arg VITE_SUPABASE_PUBLISHABLE_KEY=... . && docker run -p 8787:8787 vesti
FROM node:22-slim
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm install
COPY . .
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_PUBLISHABLE_KEY
RUN npx vite build
ENV PORT=8787
EXPOSE 8787
CMD ["npm", "start"]
