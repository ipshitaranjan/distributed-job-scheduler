# Use official Node image
FROM node:20

# Create app directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm install

# Copy full project
COPY . .

# Build TypeScript
RUN npm run build

# Expose API port
EXPOSE 3000

# Default command (will override in docker-compose for worker)
CMD ["node", "dist/apps/api-server/index.js"]