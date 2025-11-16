# 🤖 Automated Deployment Guide

While I cannot directly deploy to external services (I don't have access to your accounts), I've created scripts and configurations to make deployment as easy as possible.

## ✅ What's Already Done

1. ✅ **Vercel configuration** (`vercel.json`) - Frontend ready
2. ✅ **Render configuration** (`render.yaml`) - Backend template ready
3. ✅ **Server production settings** - Configured for cloud deployment
4. ✅ **Path resolution fixes** - Works in production
5. ✅ **Deployment documentation** - Complete guides

## 🚀 Quick Setup Script

Run this to check your setup:

### Windows (PowerShell)
```powershell
.\deploy-setup.ps1
```

### Mac/Linux
```bash
chmod +x deploy-setup.sh
./deploy-setup.sh
```

This script will:
- Check if git is initialized
- Verify environment files
- Check dependencies
- Test builds
- Generate a JWT secret for you

## 📋 What You Need to Do (5-10 minutes)

Since I can't access your accounts, here's what you need to do manually:

### Step 1: Push to GitHub (2 min)

```bash
# If not already done
git init
git add .
git commit -m "Ready for deployment"
git remote add origin <your-github-repo-url>
git push -u origin main
```

### Step 2: MongoDB Atlas (2 min)

1. Go to https://www.mongodb.com/cloud/atlas/register
2. Create free account → Create free cluster (M0)
3. Database Access → Add user (save username/password)
4. Network Access → Allow 0.0.0.0/0
5. Get connection string: `mongodb+srv://user:pass@cluster.mongodb.net/intervyou`

### Step 3: Deploy Backend to Render (3 min)

1. Go to https://render.com → Sign up with GitHub
2. New → Web Service → Connect your repo
3. Configure:
   - **Name**: `intervyou-backend`
   - **Build Command**: `cd server && npm install && npm run build`
   - **Start Command**: `cd server && node dist/index.js`
4. Add Environment Variables:
   ```
   NODE_ENV=production
   PORT=10000
   MONGODB_URI=<your-atlas-connection-string>
   JWT_SECRET=<generated-secret-from-script>
   OPENAI_API_KEY=<your-openai-key>
   CORS_ORIGIN=(leave empty for now)
   ```
5. Deploy → Copy the URL (e.g., `https://intervyou-backend.onrender.com`)

### Step 4: Deploy Frontend to Vercel (2 min)

1. Go to https://vercel.com → Sign up with GitHub
2. Import Project → Select your repo
3. Add Environment Variable:
   ```
   VITE_API_URL=https://your-backend-url.onrender.com/api
   ```
4. Deploy → Copy the URL (e.g., `https://intervyou.vercel.app`)

### Step 5: Update CORS (1 min)

1. Go back to Render dashboard
2. Your backend service → Environment
3. Update `CORS_ORIGIN` to your Vercel URL:
   ```
   CORS_ORIGIN=https://your-frontend.vercel.app
   ```
4. Save (auto-redeploys)

## 🎯 That's It!

Your app should now be live! Visit your Vercel URL to test it.

## 🆘 Need Help?

- **Build fails?** Check the deployment logs in Vercel/Render dashboard
- **CORS errors?** Make sure CORS_ORIGIN matches your frontend URL exactly
- **MongoDB connection fails?** Check IP whitelist includes 0.0.0.0/0
- **Backend spins down?** Render free tier sleeps after 15 min (first request takes ~30s)

## 📚 More Details

- **Quick Reference**: [DEPLOYMENT_QUICK_START.md](./DEPLOYMENT_QUICK_START.md)
- **Full Guide**: [DEPLOYMENT.md](./DEPLOYMENT.md)

---

**Note**: I've automated everything I can. The remaining steps require your accounts, but they're straightforward and well-documented! 🚀



