FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install

# We need prisma client here too if it uses the same DB
COPY ../auth-service/prisma ./prisma/
# Wait, this path is outside the build context if I run from backend/attendance-service.
# I should probably have a shared prisma folder or copy it carefully.
# For now, I'll copy the prisma folder into the attendance service folder too.

RUN npx prisma generate

COPY . .

EXPOSE 5000
CMD ["npm", "start"]
