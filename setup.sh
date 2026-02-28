#!/bin/bash
set -e

echo "🧠 CodeMind Setup"
echo "================="

# Check prerequisites
command -v node >/dev/null 2>&1 || { echo "Node.js is required. Install from https://nodejs.org"; exit 1; }
command -v docker >/dev/null 2>&1 || { echo "Docker is required. Install from https://docker.com"; exit 1; }

# Check for .env file
if [ ! -f "apps/backend/.env" ]; then
  echo ""
  echo "📋 Creating .env file from template..."
  cp apps/backend/.env.example apps/backend/.env
  echo "⚠️  Please fill in your API keys in apps/backend/.env before continuing"
  echo "   Required: OPENAI_API_KEY, ANTHROPIC_API_KEY, JWT_SECRET, JWT_REFRESH_SECRET"
  exit 0
fi

echo ""
echo "🐳 Starting Docker infrastructure..."
docker-compose up -d postgres redis
echo "Waiting for PostgreSQL to be ready..."
sleep 5

echo ""
echo "📦 Installing backend dependencies..."
cd apps/backend
npm install

echo ""
echo "🗄️  Running database migrations..."
npx prisma migrate dev --name init
npx prisma generate

echo ""
echo "📦 Installing frontend dependencies..."
cd ../frontend
npm install

echo ""
echo "✅ Setup complete!"
echo ""
echo "To start the development servers:"
echo "  Terminal 1 (backend):  cd apps/backend && npm run start:dev"
echo "  Terminal 2 (frontend): cd apps/frontend && npm run dev"
echo ""
echo "Then open http://localhost:5173"
