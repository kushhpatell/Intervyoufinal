#!/bin/bash
# IntervYou Deployment Setup Script
# This script helps prepare your project for deployment

echo "🚀 IntervYou Deployment Setup"
echo "================================"
echo ""

# Check if git is initialized
if [ ! -d .git ]; then
    echo "⚠️  Git not initialized. Initializing..."
    git init
    echo "✅ Git initialized"
    echo ""
    echo "📝 Next steps:"
    echo "   1. Create a GitHub repository"
    echo "   2. Run: git remote add origin <your-repo-url>"
    echo "   3. Run: git add ."
    echo "   4. Run: git commit -m 'Initial commit'"
    echo "   5. Run: git push -u origin main"
    echo ""
else
    echo "✅ Git repository found"
fi

# Check for .env files
echo ""
echo "📋 Checking environment files..."

if [ ! -f .env ]; then
    echo "⚠️  Frontend .env not found"
    echo "   Create .env with: VITE_API_URL=http://localhost:4000/api"
else
    echo "✅ Frontend .env exists"
fi

if [ ! -f server/.env ]; then
    echo "⚠️  Backend .env not found"
    echo "   See server/.env.example for required variables"
else
    echo "✅ Backend .env exists"
fi

# Check if dependencies are installed
echo ""
echo "📦 Checking dependencies..."

if [ ! -d node_modules ]; then
    echo "⚠️  Frontend dependencies not installed"
    echo "   Run: npm install"
else
    echo "✅ Frontend dependencies installed"
fi

if [ ! -d server/node_modules ]; then
    echo "⚠️  Backend dependencies not installed"
    echo "   Run: cd server && npm install"
else
    echo "✅ Backend dependencies installed"
fi

# Test builds
echo ""
echo "🔨 Testing builds..."

echo "Building frontend..."
if npm run build > /dev/null 2>&1; then
    echo "✅ Frontend build successful"
else
    echo "❌ Frontend build failed"
fi

echo "Building backend..."
cd server
if npm run build > /dev/null 2>&1; then
    echo "✅ Backend build successful"
else
    echo "❌ Backend build failed"
fi
cd ..

# Generate JWT secret
echo ""
echo "🔑 Generating JWT secret..."
JWT_SECRET=$(openssl rand -base64 32 2>/dev/null || cat /dev/urandom | tr -dc 'a-zA-Z0-9' | fold -w 32 | head -n 1)
if [ ! -z "$JWT_SECRET" ]; then
    echo "Generated JWT Secret (save this!):"
    echo "$JWT_SECRET"
    echo ""
    echo "Use this for JWT_SECRET in your backend environment variables"
else
    echo "⚠️  Could not generate JWT secret automatically"
    echo "   Generate one manually or use: openssl rand -base64 32"
fi

# Summary
echo ""
echo "================================"
echo "📚 Next Steps:"
echo ""
echo "1. 📖 Read DEPLOYMENT_QUICK_START.md for quick deployment"
echo "2. 📖 Read DEPLOYMENT.md for detailed instructions"
echo ""
echo "3. 🗄️  Set up MongoDB Atlas (free tier)"
echo "4. 🚀 Deploy backend to Render or Railway"
echo "5. 🎨 Deploy frontend to Vercel"
echo "6. 🔄 Update CORS_ORIGIN in backend with frontend URL"
echo ""
echo "✨ Good luck with your deployment!"



