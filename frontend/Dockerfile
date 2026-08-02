# Use lightweight Node 20 alpine image
FROM node:20-alpine

# Set working directory
WORKDIR /app

# Copy package descriptors first to leverage layer cache
COPY package*.json ./

# Install frontend dependencies
RUN npm install

# Copy application files
COPY . .

# Expose Vite development server port
EXPOSE 3000

# Start Vite dev server binding to host interface
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0", "--port", "3000"]
