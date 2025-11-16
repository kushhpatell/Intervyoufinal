import { Router, Request, Response, NextFunction } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { User, InterviewSession } from './models.js';
import { config } from './config.js';
import { generateUniqueQuestions } from './ai.js';

const router = Router();

// Friendly GET on /api to make visiting /api in a browser useful.
router.get('/', (_req, res) => {
	return res.json({ ok: true, message: 'IntervYou API - see /health and /api/auth/* for endpoints' });
});

function createToken(userId: string) {
	return jwt.sign({ sub: userId }, config.jwtSecret, { expiresIn: '7d' });
}

function authMiddleware(req: Request, res: Response, next: NextFunction) {
	const authHeader = req.headers.authorization;
	if (!authHeader?.startsWith('Bearer ')) {
		return res.status(401).json({ message: 'Missing token' });
	}
	const token = authHeader.slice('Bearer '.length);
	try {
		const payload = jwt.verify(token, config.jwtSecret) as { sub: string };
		(req as any).userId = payload.sub;
		next();
	} catch (err) {
		return res.status(401).json({ message: 'Invalid token' });
	}
}

// Auth
router.post('/auth/register', async (req, res) => {
	try {
		const { username, email, password } = req.body as { username: string; email: string; password: string };
		if (!username || !email || !password) return res.status(400).json({ message: 'Missing fields' });
		const exists = await User.findOne({ $or: [{ username }, { email }] });
		if (exists) return res.status(409).json({ message: 'Username or email already exists' });
		const passwordHash = await bcrypt.hash(password, 10);
		const user = await User.create({ username, email, passwordHash });
		const token = createToken(user.id);
		return res.status(201).json({ token, user: { id: user.id, username: user.username, email: user.email } });
	} catch (e) {
		return res.status(500).json({ message: 'Registration failed' });
	}
});

router.post('/auth/login', async (req, res) => {
	try {
		const { username, password } = req.body as { username: string; password: string };
		if (!username || !password) return res.status(400).json({ message: 'Missing fields' });
		const user = await User.findOne({ $or: [{ username }, { email: username }] });
		if (!user) return res.status(404).json({ message: 'User not found' });
		const ok = await bcrypt.compare(password, user.passwordHash);
		if (!ok) return res.status(401).json({ message: 'Invalid credentials' });
		user.lastLogin = new Date();
		await user.save();
		const token = createToken(user.id);
		return res.json({ token, user: { id: user.id, username: user.username, email: user.email } });
	} catch (e) {
		return res.status(500).json({ message: 'Login failed' });
	}
});

router.get('/auth/me', authMiddleware, async (req, res) => {
	const user = await User.findById((req as any).userId).select('username email');
	if (!user) return res.status(404).json({ message: 'Not found' });
	return res.json({ id: user.id, username: user.username, email: user.email });
});

// AI - generate questions (non-repeating per user)
// This endpoint is public so non-authenticated users can still request question sets.
router.post('/ai/generate-questions', async (req, res) => {
	try {
	console.log('[AI] generate-questions request body:', JSON.stringify(req.body));
	// Prefer authenticated userId (if the request was proxied through auth middleware),
	// otherwise allow a client-provided userId in the body for anonymous deduplication.
	const authUserId = (req as any).userId as string | undefined;
	let { type, role, level, count, userId: bodyUserId, clientId, duration } = req.body as { type?: string; role?: string; level?: string; count?: number; userId?: string; clientId?: string; duration?: string };

	// Default empty/missing values so clients don't get a 400 when they omit optional fields
	type = (type && String(type).trim()) || 'behavioral';
	role = (role && String(role).trim()) || '';
	level = (level && String(level).trim()) || 'entry';

	// If role is UPSC (case-insensitive), always use UPSC question set
	if (String(role).toLowerCase() === 'upsc') type = 'upsc';

	// Default to 15 questions for a full practice run, but cap at 20 to keep sessions reasonable
	const requestedCount = Math.min(Math.max(Number(count) || 15, 1), 20);
	// If an authenticated userId exists use it; otherwise only accept a body userId
	// when it looks like a valid Mongo ObjectId. Anonymous client ids like 'anon_abc'
	// are ignored for DB queries to avoid Mongoose cast errors.
	const effectiveUserId = authUserId
		? authUserId
		: (typeof bodyUserId === 'string' && mongoose.isValidObjectId(bodyUserId) ? bodyUserId : '');
	// pass clientId and duration through for anonymous dedupe and question complexity
	const questions = await generateUniqueQuestions({ userId: effectiveUserId, clientId: typeof clientId === 'string' ? clientId : '', type, role, level, count: requestedCount, duration: duration || '30' });
	console.log(`[AI] returning ${questions.length} questions (userId=${effectiveUserId || 'none'})`);
	return res.json({ questions });
	} catch (e: any) {
	return res.status(500).json({ message: e?.message || 'Failed to generate questions' });
	}
});

// Score a user's answer using configured AI provider (requires server API key)
router.post('/ai/score-answer', async (req, res) => {
	try {
		const { question, answer, expected } = req.body as { question: string; answer: string; expected?: string };
		if (!question || !answer) return res.status(400).json({ message: 'Missing question or answer' });
		const result = await (await import('./ai.js')).scoreAnswer(question, answer, expected);
		return res.json(result);
	} catch (e: any) {
		console.error('Scoring failed:', e?.message || e);
		return res.status(500).json({ message: e?.message || 'Scoring failed' });
	}
});

// Sessions
router.post('/sessions', authMiddleware, async (req, res) => {
	try {
		const userId = (req as any).userId as string;
		const { type, level, role, duration, score, feedback, strengths, improvements } = req.body;
		const session = await InterviewSession.create({
			userId,
			type,
			level,
			role,
			duration,
			score,
			feedback,
			strengths,
			improvements,
		});
		return res.status(201).json(session);
	} catch (e) {
		return res.status(500).json({ message: 'Failed to create session' });
	}
});

router.get('/sessions', authMiddleware, async (req, res) => {
	const userId = (req as any).userId as string;
	const sessions = await InterviewSession.find({ userId }).sort({ createdAt: -1 });
	return res.json(sessions);
});

router.get('/sessions/:id', authMiddleware, async (req, res) => {
	const userId = (req as any).userId as string;
	const session = await InterviewSession.findOne({ _id: req.params.id, userId });
	if (!session) return res.status(404).json({ message: 'Not found' });
	return res.json(session);
});

router.delete('/sessions/:id', authMiddleware, async (req, res) => {
	const userId = (req as any).userId as string;
	await InterviewSession.deleteOne({ _id: req.params.id, userId });
	return res.json({ ok: true });
});

export default router;
