# ⚡ Quick Deployment Checklist

## 🎯 Pre-Deployment Checklist

- [ ] Code pushed to GitHub
- [ ] MongoDB Atlas account created
- [ ] OpenAI API key ready
- [ ] Vercel account ready
- [ ] Render account ready

## 📝 Step-by-Step (5 minutes)

### 1. MongoDB Atlas (2 min)
```
1. Create free cluster
2. Create database user
3. Whitelist IP: 0.0.0.0/0
4. Copy connection string
```

### 2. Render Backend (2 min)
```
1. New Web Service → Connect GitHub
2. Build: cd server && npm install && npm run build
3. Start: cd server && node dist/index.js
4. Add env vars:
   - MONGODB_URI=<your-atlas-uri>
   - JWT_SECRET=<random-string>
   - OPENAI_API_KEY=<your-key>
   - CORS_ORIGIN=(leave empty for now)
5. Deploy → Copy URL
```

### 3. Vercel Frontend (1 min)
```
1. Import GitHub repo
2. Add env var:
   - VITE_API_URL=https://your-backend.onrender.com/api
3. Deploy → Copy URL
```

### 4. Update CORS
```
1. Go to Render → Environment
2. Set CORS_ORIGIN=https://your-frontend.vercel.app
3. Save (auto-redeploys)
```

## 🔑 Environment Variables

### Backend (Render)
```
NODE_ENV=production
PORT=10000
MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/intervyou
JWT_SECRET=<generate-with: openssl rand -base64 32>
CORS_ORIGIN=https://your-app.vercel.app
OPENAI_API_KEY=sk-...
```

### Frontend (Vercel)
```
VITE_API_URL=https://your-backend.onrender.com/api
```

## ✅ Test URLs

- Frontend: `https://your-app.vercel.app`
- Backend Health: `https://your-backend.onrender.com/health`
- Backend API: `https://your-backend.onrender.com/api`

## 🆘 Common Issues

**Backend spins down?** → Render free tier sleeps after 15 min. First request takes ~30s.

**CORS errors?** → Check CORS_ORIGIN matches frontend URL exactly (with https://)

**MongoDB connection fails?** → Check IP whitelist includes 0.0.0.0/0

**Build fails?** → Check logs in deployment platform dashboard

---

📖 **Full Guide**: See [DEPLOYMENT.md](./DEPLOYMENT.md) for detailed instructions.


