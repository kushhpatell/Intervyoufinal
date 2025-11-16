# IntervYou Deployment Setup Script
# This script helps prepare your project for deployment

Write-Host "IntervYou Deployment Setup" -ForegroundColor Cyan
Write-Host "================================" -ForegroundColor Cyan
Write-Host ""

# Check if git is initialized
if (-not (Test-Path .git)) {
    Write-Host "WARNING: Git not initialized. Initializing..." -ForegroundColor Yellow
    git init
    Write-Host "SUCCESS: Git initialized" -ForegroundColor Green
    Write-Host ""
    Write-Host "Next steps:" -ForegroundColor Yellow
    Write-Host "   1. Create a GitHub repository"
    Write-Host "   2. Run: git remote add origin [your-repo-url]"
    Write-Host "   3. Run: git add ."
    Write-Host "   4. Run: git commit -m 'Initial commit'"
    Write-Host "   5. Run: git push -u origin main"
    Write-Host ""
} else {
    Write-Host "SUCCESS: Git repository found" -ForegroundColor Green
}

# Check for .env files
Write-Host ""
Write-Host "Checking environment files..." -ForegroundColor Cyan

if (-not (Test-Path .env)) {
    Write-Host "WARNING: Frontend .env not found" -ForegroundColor Yellow
    Write-Host "   Create .env with: VITE_API_URL=http://localhost:4000/api" -ForegroundColor Gray
} else {
    Write-Host "SUCCESS: Frontend .env exists" -ForegroundColor Green
}

if (-not (Test-Path server/.env)) {
    Write-Host "WARNING: Backend .env not found" -ForegroundColor Yellow
    Write-Host "   See server/.env.example for required variables" -ForegroundColor Gray
} else {
    Write-Host "SUCCESS: Backend .env exists" -ForegroundColor Green
}

# Check if dependencies are installed
Write-Host ""
Write-Host "Checking dependencies..." -ForegroundColor Cyan

if (-not (Test-Path node_modules)) {
    Write-Host "WARNING: Frontend dependencies not installed" -ForegroundColor Yellow
    Write-Host "   Run: npm install" -ForegroundColor Gray
} else {
    Write-Host "SUCCESS: Frontend dependencies installed" -ForegroundColor Green
}

if (-not (Test-Path server/node_modules)) {
    Write-Host "WARNING: Backend dependencies not installed" -ForegroundColor Yellow
    Write-Host "   Run: cd server; npm install" -ForegroundColor Gray
} else {
    Write-Host "SUCCESS: Backend dependencies installed" -ForegroundColor Green
}

# Test builds
Write-Host ""
Write-Host "Testing builds..." -ForegroundColor Cyan

Write-Host "Building frontend..." -ForegroundColor Gray
try {
    $null = npm run build 2>&1
    if ($LASTEXITCODE -eq 0) {
        Write-Host "SUCCESS: Frontend build successful" -ForegroundColor Green
    } else {
        Write-Host "ERROR: Frontend build failed" -ForegroundColor Red
    }
} catch {
    Write-Host "ERROR: Frontend build failed: $_" -ForegroundColor Red
}

Write-Host "Building backend..." -ForegroundColor Gray
try {
    Push-Location server
    $null = npm run build 2>&1
    if ($LASTEXITCODE -eq 0) {
        Write-Host "SUCCESS: Backend build successful" -ForegroundColor Green
    } else {
        Write-Host "ERROR: Backend build failed" -ForegroundColor Red
    }
    Pop-Location
} catch {
    Write-Host "ERROR: Backend build failed: $_" -ForegroundColor Red
    if ((Get-Location).Path -like "*server*") {
        Pop-Location
    }
}

# Generate JWT secret
Write-Host ""
Write-Host "Generating JWT secret..." -ForegroundColor Cyan
try {
    $chars = 65..90 + 97..122 + 48..57
    $jwtSecret = -join ($chars | Get-Random -Count 32 | ForEach-Object {[char]$_})
    Write-Host "Generated JWT Secret (save this!):" -ForegroundColor Yellow
    Write-Host $jwtSecret -ForegroundColor White
    Write-Host ""
    Write-Host "Use this for JWT_SECRET in your backend environment variables" -ForegroundColor Gray
} catch {
    Write-Host "WARNING: Could not generate JWT secret automatically" -ForegroundColor Yellow
    Write-Host "   Generate one manually or use: openssl rand -base64 32" -ForegroundColor Gray
}

# Summary
Write-Host ""
Write-Host "================================" -ForegroundColor Cyan
Write-Host "Next Steps:" -ForegroundColor Cyan
Write-Host ""
Write-Host "1. Read DEPLOYMENT_QUICK_START.md for quick deployment" -ForegroundColor White
Write-Host "2. Read DEPLOYMENT.md for detailed instructions" -ForegroundColor White
Write-Host ""
Write-Host "3. Set up MongoDB Atlas (free tier)" -ForegroundColor White
Write-Host "4. Deploy backend to Render or Railway" -ForegroundColor White
Write-Host "5. Deploy frontend to Vercel" -ForegroundColor White
Write-Host "6. Update CORS_ORIGIN in backend with frontend URL" -ForegroundColor White
Write-Host ""
Write-Host "Good luck with your deployment!" -ForegroundColor Green
