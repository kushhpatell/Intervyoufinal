# 🚀 Free Deployment Guide for IntervYou

This guide will help you deploy your IntervYou application completely free using:
- **Frontend**: Vercel (free tier)
- **Backend**: Render (free tier)
- **Database**: MongoDB Atlas (free tier)

## 📋 Prerequisites

1. GitHub account (for hosting your code)
2. Vercel account (free)
3. Render account (free)
4. MongoDB Atlas account (free)

## 🗄️ Step 1: Set Up MongoDB Atlas (Free Database)

1. Go to [MongoDB Atlas](https://www.mongodb.com/cloud/atlas/register)
2. Create a free account
3. Create a new cluster (choose the free M0 tier)
4. Create a database user:
   - Go to "Database Access" → "Add New Database User"
   - Choose "Password" authentication
   - Save the username and password securely
5. Whitelist IP addresses:
   - Go to "Network Access" → "Add IP Address"
   - Click "Allow Access from Anywhere" (0.0.0.0/0) for simplicity
6. Get your connection string:
   - Go to "Database" → "Connect" → "Connect your application"
   - Copy the connection string (looks like: `mongodb+srv://username:password@cluster.mongodb.net/`)
   - Replace `<password>` with your actual password
   - Add database name: `mongodb+srv://username:password@cluster.mongodb.net/intervyou`

**Save this connection string - you'll need it for the backend!**

## 🔧 Step 2: Deploy Backend to Render

1. **Push your code to GitHub** (if not already done):
   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   git remote add origin <your-github-repo-url>
   git push -u origin main
   ```

2. **Go to [Render](https://render.com)** and sign up/login

3. **Create a new Web Service**:
   - Click "New +" → "Web Service"
   - Connect your GitHub repository
   - Select your repository

4. **Configure the service**:
   - **Name**: `intervyou-backend` (or any name you prefer)
   - **Environment**: `Node`
   - **Build Command**: `cd server && npm install && npm run build`
   - **Start Command**: `cd server && node dist/index.js`
   - **Plan**: Select "Free" (note: free tier spins down after 15 min of inactivity)

5. **Add Environment Variables**:
   Click "Advanced" → "Add Environment Variable" and add:
   ```
   NODE_ENV=production
   PORT=10000
   MONGODB_URI=<your-mongodb-atlas-connection-string>
   JWT_SECRET=<generate-a-random-secret-string>
   CORS_ORIGIN=<will-update-after-frontend-deployment>
   OPENAI_API_KEY=<your-openai-api-key>
   ```
   
   **Important Notes**:
   - `JWT_SECRET`: Generate a strong random string (you can use: `openssl rand -base64 32`)
   - `CORS_ORIGIN`: Leave this empty for now, we'll update it after deploying the frontend
   - `OPENAI_API_KEY`: Get from [OpenAI Platform](https://platform.openai.com/api-keys)

6. **Deploy**:
   - Click "Create Web Service"
   - Wait for deployment to complete
   - **Copy your backend URL** (e.g., `https://intervyou-backend.onrender.com`)

## 🎨 Step 3: Deploy Frontend to Vercel

1. **Go to [Vercel](https://vercel.com)** and sign up/login with GitHub

2. **Import your project**:
   - Click "Add New..." → "Project"
   - Import your GitHub repository
   - Select the repository

3. **Configure the project**:
   - **Framework Preset**: Vite (should auto-detect)
   - **Root Directory**: `./` (root)
   - **Build Command**: `npm run build` (default)
   - **Output Directory**: `dist` (default)
   - **Install Command**: `npm install` (default)

4. **Add Environment Variables**:
   Click "Environment Variables" and add:
   ```
   VITE_API_URL=https://your-backend-url.onrender.com/api
   ```
   Replace `your-backend-url` with your actual Render backend URL from Step 2.

5. **Deploy**:
   - Click "Deploy"
   - Wait for deployment to complete
   - **Copy your frontend URL** (e.g., `https://intervyou.vercel.app`)

## 🔄 Step 4: Update CORS in Backend

1. Go back to Render dashboard
2. Find your backend service
3. Go to "Environment" tab
4. Update `CORS_ORIGIN` to your Vercel frontend URL:
   ```
   CORS_ORIGIN=https://your-frontend-url.vercel.app
   ```
5. Click "Save Changes" - this will trigger a redeploy

## ✅ Step 5: Verify Deployment

1. **Test Frontend**: Visit your Vercel URL
2. **Test Backend**: Visit `https://your-backend-url.onrender.com/health`
   - Should return: `{"ok":true}`
3. **Test API**: Visit `https://your-backend-url.onrender.com/api`
   - Should return API info

## 🎯 Alternative: Railway (Backend)

If Render's free tier doesn't work for you (it spins down after inactivity), you can use **Railway** instead:

1. Go to [Railway](https://railway.app)
2. Sign up with GitHub
3. Click "New Project" → "Deploy from GitHub repo"
4. Select your repository
5. Add a service → Select your repo
6. Configure:
   - **Root Directory**: `server`
   - **Build Command**: `npm install && npm run build`
   - **Start Command**: `node dist/index.js`
7. Add environment variables (same as Render)
8. Deploy!

**Railway Free Tier**: $5 credit/month (usually enough for small projects)

## 📝 Environment Variables Summary

### Frontend (.env or Vercel)
```
VITE_API_URL=https://your-backend-url.onrender.com/api
```

### Backend (Render/Railway)
```
NODE_ENV=production
PORT=10000 (Render) or auto (Railway)
MONGODB_URI=mongodb+srv://...
JWT_SECRET=<random-secret>
CORS_ORIGIN=https://your-frontend.vercel.app
OPENAI_API_KEY=sk-...
```

## 🐛 Troubleshooting

### Backend not connecting to MongoDB
- Check MongoDB Atlas IP whitelist includes Render's IPs (or 0.0.0.0/0)
- Verify connection string has correct password
- Check MongoDB Atlas cluster is running

### CORS errors
- Ensure `CORS_ORIGIN` in backend matches your frontend URL exactly
- Include protocol (https://) in CORS_ORIGIN
- Check browser console for exact error

### Backend spins down (Render free tier)
- First request after 15 min inactivity takes ~30 seconds
- Consider upgrading to paid tier or using Railway
- Or use a service like [UptimeRobot](https://uptimerobot.com) to ping your backend every 5 minutes

### Build failures
- Check build logs in Vercel/Render dashboard
- Ensure all dependencies are in `package.json`
- Verify TypeScript compiles without errors locally first

## 🔒 Security Notes

1. **Never commit `.env` files** - they're in `.gitignore`
2. **Use strong JWT_SECRET** - generate with: `openssl rand -base64 32`
3. **Keep MongoDB password secure** - don't share connection strings
4. **Rotate API keys** if they're exposed

## 📚 Additional Resources

- [Vercel Documentation](https://vercel.com/docs)
- [Render Documentation](https://render.com/docs)
- [MongoDB Atlas Documentation](https://docs.atlas.mongodb.com)
- [Railway Documentation](https://docs.railway.app)

## 🎉 You're Done!

Your IntervYou app should now be live and accessible to the world! Share your frontend URL with others to test it out.

---

**Need Help?** Check the logs in your deployment platforms or open an issue in your repository.


