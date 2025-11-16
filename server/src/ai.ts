import { InterviewSession, IssuedQuestion } from './models.js';
import OpenAI from 'openai';
import fs from 'fs';
import path from 'path';

export interface GenerateQuestionsInput {
	userId?: string;
	clientId?: string;
	type?: 'behavioral' | 'technical' | 'leadership' | 'upsc' | 'machine-learning' | string;
	role?: string;
	level?: 'entry' | 'mid' | 'senior' | string;
	count?: number;
	duration?: string;
}

// Load ML questions from JSON file
function loadMLQuestions() {
	try {
		// Try multiple paths to handle both development and production
		const possiblePaths = [
			path.join(process.cwd(), '..', 'questions_ml.json'), // Development: server/ -> ../
			path.join(process.cwd(), 'questions_ml.json'), // Production: if file is copied to server/
			path.resolve(__dirname, '..', '..', 'questions_ml.json'), // Alternative path
		];
		
		let mlQuestionsData: string | null = null;
		for (const mlQuestionsPath of possiblePaths) {
			try {
				if (fs.existsSync(mlQuestionsPath)) {
					mlQuestionsData = fs.readFileSync(mlQuestionsPath, 'utf8');
					break;
				}
			} catch {
				// Try next path
				continue;
			}
		}
		
		if (!mlQuestionsData) {
			throw new Error('questions_ml.json not found in any expected location');
		}
		
		const mlQuestions = JSON.parse(mlQuestionsData);
		
		// Group questions by difficulty level
		const questionsByLevel: Record<string, string[]> = {
			entry: [],
			mid: [],
			senior: []
		};
		
		mlQuestions.forEach((q: any) => {
			const difficulty = q.difficulty?.toLowerCase();
			if (difficulty === 'easy' && questionsByLevel.entry) {
				questionsByLevel.entry.push(q.question);
			} else if (difficulty === 'medium' && questionsByLevel.mid) {
				questionsByLevel.mid.push(q.question);
			} else if (difficulty === 'hard' && questionsByLevel.senior) {
				questionsByLevel.senior.push(q.question);
			}
		});
		
		return questionsByLevel;
	} catch (error) {
		console.warn('Failed to load ML questions:', error);
		return { entry: [], mid: [], senior: [] };
	}
}

// Load ML questions
const ML_QUESTIONS = loadMLQuestions();

// Expanded template bank. The generator will create variants from these.
const QUESTION_TEMPLATES: Record<string, Record<string, string[]>> = {
	behavioral: {
		entry: [
			'Tell me about a time you faced a challenge and how you handled it.',
			'Describe a situation when you had to learn something new quickly. How did you approach it?',
			'Give an example of when you received feedback and how you responded.',
			'Tell me about a time you worked with someone difficult and how you managed the relationship.',
			'Describe a time you had to meet a tight deadline — what did you do to succeed?'
		],
		mid: [
			'Describe a project where you led cross-functional stakeholders to success.',
			'Tell me about a time you made a decision under uncertainty and what happened.',
			'Give an example of when you improved a process that saved time or cost.'
		],
		senior: [
			'Share an example of transforming team performance under your leadership.',
			'Describe a time when you had to balance competing strategic priorities and how you decided.',
			'Tell me about a high-stakes decision you made and the outcome.'
		]
	},
	technical: {
		entry: [
			'Tell me about a challenging bug you recently fixed and your debugging process.',
			'How do you ensure your code is maintainable and well-documented?',
			'Describe your approach to testing and quality assurance in your projects.',
			'What development tools and frameworks do you prefer and why?',
			'How do you stay updated with new technologies and programming languages?'
		],
		mid: [
			'Describe a complex system you designed and the architectural decisions you made.',
			'Tell me about a time you had to optimize performance in a critical application.',
			'How do you approach code reviews and what do you look for?',
			'Describe your experience with database design and query optimization.',
			'How do you handle technical debt in ongoing projects?'
		],
		senior: [
			'Explain a major architectural decision you made and its business impact.',
			'How do you evaluate and mitigate technical risks in large-scale systems?',
			'Describe your approach to building and leading technical teams.',
			'How do you balance innovation with stability in technical solutions?',
			'Tell me about your experience with cloud architecture and scalability.'
		]
	},
	leadership: {
		entry: [
			'Tell me about a time you helped a team member improve their performance.',
			'Describe a situation where you had to give difficult feedback and how you handled it.',
			'How do you motivate team members when facing challenging deadlines?',
			'Describe your approach to conflict resolution within a team.',
			'Tell me about a time you had to make an unpopular decision and how you communicated it.'
		],
		mid: [
			'Describe how you led organizational change while maintaining team morale.',
			'Tell me about a time you built alignment across multiple teams or departments.',
			'How do you identify and develop emerging leaders in your team?',
			'Describe your approach to managing remote or distributed teams.',
			'Tell me about a crisis situation you managed and how you led your team through it.'
		],
		senior: [
			'Discuss your experience leading a company-wide strategic initiative from conception to execution.',
			'Describe how you develop organizational culture and scale leadership principles.',
			'How do you balance short-term business needs with long-term strategic vision?',
			'Tell me about your approach to succession planning and leadership development.',
			'Describe how you handle board-level presentations and stakeholder management.'
		]
	},
	/* case-study templates removed in revert */
	upsc: {
		entry: [
			'Why do you want to pursue civil services and what motivates you?',
			'Tell us about your background and how it prepares you for public service.'
		],
		mid: [
			'How would you design a policy to improve rural livelihoods in a specific state?',
			'Discuss an example of policy coordination between departments.'
		],
		senior: [
			'Outline a long-term strategy for inclusive national development.',
			'How would you prioritize competing national goals with limited resources?'
		]
	},
	'machine-learning': {
		entry: (ML_QUESTIONS.entry && ML_QUESTIONS.entry.length > 0) ? ML_QUESTIONS.entry : [
			'What is machine learning and how does it differ from traditional programming?',
			'Explain the difference between supervised and unsupervised learning.',
			'What is overfitting and how can you prevent it?'
		],
		mid: (ML_QUESTIONS.mid && ML_QUESTIONS.mid.length > 0) ? ML_QUESTIONS.mid : [
			'Describe the bias-variance tradeoff in machine learning.',
			'How would you handle imbalanced datasets in classification?',
			'Explain the difference between L1 and L2 regularization.'
		],
		senior: (ML_QUESTIONS.senior && ML_QUESTIONS.senior.length > 0) ? ML_QUESTIONS.senior : [
			'How would you evaluate a time-series forecasting model?',
			'Explain the transformer self-attention mechanism and why positional encoding is required.',
			'Describe your approach to model selection and hyperparameter tuning.'
		]
	}
};

// Produce simple AI-like variants locally by rephrasing and adding role/level hints.
// normalize helper moved to top-level so produceVariants and generator share the same fingerprint logic
function normalizeText(s: string) {
	return String(s || '')
		.toLowerCase()
		.replace(/[\p{P}\p{S}]/gu, ' ')
		.replace(/\s+/g, ' ')
		.trim();
}

// lightweight tokenizer and stopword removal for fuzzy dedupe
const STOPWORDS = new Set([
	'the','a','an','and','or','to','of','in','on','for','with','by','is','are','be','as','that','this','it','what','when','how','why','you'
]);

function tokenizeNorm(n: string) {
	return n.split(/\s+/).map(s => s.trim()).filter(s => s.length > 2 && !STOPWORDS.has(s));
}

function jaccard(a: string[], b: string[]) {
	if (!a.length || !b.length) return 0;
	const sa = new Set(a);
	const sb = new Set(b);
	let inter = 0;
	for (const x of sa) if (sb.has(x)) inter++;
	const uni = new Set([...sa, ...sb]).size;
	return inter / uni;
}

function produceVariants(base: string[], role: string | undefined, level: string | undefined, seen: Set<string>, needed: number) {
	const variants: string[] = [];
	const roleHint = role ? ` for a ${role}` : '';
	const levelHint = level === 'entry' ? ' (junior perspective)' : level === 'mid' ? ' (mid-level perspective)' : level === 'senior' ? ' (senior perspective)' : '';

	// small phrase patterns to prepend/append
	const prefixes = ['Can you', 'Please', 'Tell me', 'Walk me through', 'How would you'];
	const suffixes = ['', ' — give a concrete example.', ' — what was the outcome?', ' and why?'];

		// helper to produce small paraphrases by swapping clauses and adding hints
		function makeCandidate(template: string | undefined, prefix: string | undefined, suffix: string | undefined) {
			const tpl = String(template || '').replace(/[\.!?]+$/g, '').trim();
			const pfx = String(prefix || '').trim();
			const sfx = String(suffix || '').trim();
			const joined = `${pfx} ${tpl}${roleHint}${levelHint}${sfx}`.replace(/\s+/g, ' ').trim();
			return joined;
		}

		let i = 0;
		while (variants.length < needed && i < base.length * prefixes.length * suffixes.length) {
			const b = base[i % base.length];
			const p = prefixes[i % prefixes.length];
			const s = suffixes[Math.floor(i / prefixes.length) % suffixes.length];
			const candidate = makeCandidate(b, p, s);
			const normalizedCandidate = normalizeText(candidate);
			// Title-case candidate for presentation
			const presentable = candidate.charAt(0).toUpperCase() + candidate.slice(1);
			if (!seen.has(normalizedCandidate) && !variants.includes(presentable)) {
				variants.push(presentable);
				seen.add(normalizedCandidate);
			}
			i++;
		}

	// If still short, create shorter paraphrases by rephrasing starts
	const fallbackPhrases = ['Describe', 'Explain', 'Share an example of', 'How did you'];
	let j = 0;
	while (variants.length < needed && j < base.length * fallbackPhrases.length) {
		const b = base[j % base.length];
		const f = fallbackPhrases[j % fallbackPhrases.length];
		const candidate = `${f} ${b}`.replace(/\s+/g, ' ').trim();
		const normalizedCandidate = normalizeText(candidate);
		const presentable = candidate.charAt(0).toUpperCase() + candidate.slice(1);
		if (!seen.has(normalizedCandidate) && !variants.includes(presentable)) {
			variants.push(presentable);
			seen.add(normalizedCandidate);
		}
		j++;
	}

	return variants;
}

// Optional external AI via Hugging Face Inference API (free tier available).
async function callHuggingFaceModel(model: string, token: string, prompt: string) {
	const url = `https://api-inference.huggingface.co/models/${model}`;
	console.log('[HF] calling model:', model, 'prompt(len)=', String(prompt).length);
	const res = await fetch(url, {
		method: 'POST',
		headers: {
			'Authorization': `Bearer ${token}`,
			'Content-Type': 'application/json'
		},
		body: JSON.stringify({ inputs: prompt, parameters: { max_new_tokens: 256, do_sample: true, top_k: 50, top_p: 0.95 } })
	});

	if (!res.ok) {
		const txt = await res.text();
		console.warn('[HF] non-OK response', res.status, txt ? (txt.slice(0, 500) + (txt.length > 500 ? '...' : '')) : '');
		throw new Error(`HF inference failed: ${res.status} ${txt}`);
	}

	// Many models return { generated_text } or a plain text string. Handle both.
	const contentType = res.headers.get('content-type') || '';
	const text = await res.text();
	console.log('[HF] raw response len=', String(text).length, 'preview=', text.slice(0, 400).replace(/\n/g, ' '));
	// Try JSON parse first
	try {
		const parsed = JSON.parse(text);
		// If parsed is an array of strings, return it
		if (Array.isArray(parsed)) return parsed.map(String);
		if (typeof parsed === 'object' && parsed !== null) {
			if ('generated_text' in parsed) return [String((parsed as any).generated_text)];
			// some HF endpoints return [{ generated_text: '...' }]
			if (Array.isArray((parsed as any)) && (parsed as any)[0]?.generated_text) return (parsed as any).map((p: any) => String(p.generated_text));
		}
	} catch (_) {
		// not JSON
	}

	// Fallback: return the raw text as single item
	return [text.trim()];
}

// OpenAI helper using the official SDK (uses OPENAI_API_KEY)
async function callOpenAIModel(model: string, apiKey: string, prompt: string) {
	console.log('[OpenAI] calling model:', model, 'prompt(len)=', String(prompt).length);
	const client = new OpenAI({ apiKey });
	// Use chat completion for consistent output
	const resp = await client.chat.completions.create({
		model,
		messages: [{ role: 'user', content: prompt }],
		max_tokens: 300,
		temperature: 0.8,
	});

	// Extract text
		const text = String((resp.choices && resp.choices[0] && (resp.choices[0] as any).message?.content) || '');
	console.log('[OpenAI] response len=', String(text).length, 'preview=', text.slice(0, 400).replace(/\n/g, ' '));
	return text;
}

async function generateOpenAIQuestions(role: string | undefined, level: string | undefined, count: number, questionType: string = 'general', avoid: string[] = [], duration: string = '30') {
	const apiKey = process.env.OPENAI_API_KEY;
	const model = process.env.OPENAI_MODEL || 'gpt-4'; // Using GPT-4 for better quality
	if (!apiKey) throw new Error('Missing OPENAI_API_KEY');

	const rolePart = role ? `for a ${role} position` : '';
	const levelPart = level ? `at ${level} level` : '';
	
	// Add a unique session ID to ensure different questions each time
	const sessionId = Date.now().toString();
	
	// Enhanced question complexity based on duration and level
	let complexityLevel = 'moderate';
	if (duration === '15') {
		complexityLevel = level === 'entry' ? 'basic' : level === 'mid' ? 'moderate' : 'challenging';
	} else if (duration === '30') {
		complexityLevel = level === 'entry' ? 'moderate' : level === 'mid' ? 'challenging' : 'advanced';
	} else if (duration === '45') {
		complexityLevel = level === 'entry' ? 'challenging' : level === 'mid' ? 'advanced' : 'expert';
	} else if (duration === '60') {
		complexityLevel = level === 'entry' ? 'advanced' : level === 'mid' ? 'expert' : 'comprehensive';
	}
	
	// Adjust complexity based on experience level
	if (level === 'entry') complexityLevel = 'basic';
	else if (level === 'mid') complexityLevel = complexityLevel === 'basic' ? 'moderate' : complexityLevel;
	else if (level === 'senior' || level === 'executive') complexityLevel = 'advanced';
	
	// Add ML context if it's a machine learning question type
	let mlContext = '';
	if (questionType === 'machine-learning') {
		const mlQuestions = [
			...(ML_QUESTIONS.entry || []),
			...(ML_QUESTIONS.mid || []),
			...(ML_QUESTIONS.senior || [])
		];
		if (mlQuestions.length > 0) {
			mlContext = `\n\nHere are some example machine learning interview questions to use as reference:\n${mlQuestions.slice(0, 5).map((q, i) => `${i + 1}. ${q}`).join('\n')}\n\nGenerate similar questions that are:\n- Technical and specific to machine learning concepts\n- Varying in difficulty based on the level\n- Practical and interview-appropriate\n- Clear and well-structured`;
		}
	}
	
	// Add question type specific context
	let typeContext = '';
	if (questionType === 'technical') {
		typeContext = '\n\nFocus on technical skills, coding challenges, system design, and problem-solving abilities. Make questions practical and role-specific.';
	} else if (questionType === 'hr') {
		typeContext = '\n\nFocus on behavioral questions, situational scenarios, and soft skills. Use the STAR method framework.';
	} else if (questionType === 'leadership') {
		typeContext = '\n\nFocus on leadership scenarios, team management, decision-making, and strategic thinking. Include real-world management challenges.';
	} else if (questionType === 'upsc') {
		typeContext = '\n\nFocus on civil services preparation, governance, policy-making, and public administration. Include current affairs and analytical thinking.';
	}
	
	const avoidPart = (avoid && avoid.length) ? `\n\nDo NOT repeat or paraphrase any of the following questions (ignore punctuation/case):\n${avoid.map((s,i)=>`${i+1}. ${s}`).join('\n')}` : '';
	const prompt = `Generate ${count} unique and challenging ${complexityLevel} interview questions ${rolePart} ${levelPart}. 
	
These questions should be:
1. Highly specific to the ${role || 'role'} position
2. Appropriate for ${level || 'any'} experience level (but DO NOT mention experience levels in the questions)
3. Diverse in question types (behavioral, situational, technical, etc.)
4. Designed to reveal the candidate's true capabilities and thinking process
5. COMPLETELY DIFFERENT each time this prompt is run (avoid generic template questions)
6. Realistic questions that a professional interviewer would ask
7. Each question MUST be completely different from others in both content and structure
8. Include session ID ${sessionId} in your thinking to ensure uniqueness

For technical roles, include appropriate technical challenges. For leadership roles, focus on management scenarios.
Make questions progressively more challenging throughout the interview.
Each question should require 1-3 minutes to answer thoroughly.${typeContext}${mlContext}${avoidPart} Return the result as a JSON array of strings only.`;

	try {
		const client = new OpenAI({ apiKey });
		// Use chat completion with higher temperature for more variety
		const resp = await client.chat.completions.create({
			model,
			messages: [
				{
					role: 'system',
					content: 'You are an expert interviewer who creates challenging, unique, and relevant interview questions. Never repeat questions even with different wording. Ensure high diversity in question topics and formats.'
				},
				{ 
					role: 'user', 
					content: prompt 
				}
			],
			max_tokens: 1000,
			temperature: 1.0, // Higher temperature for more creativity
		});

		// Extract text
		const text = String((resp.choices && resp.choices[0] && (resp.choices[0] as any).message?.content) || '');
		console.log('[OpenAI] response len=', String(text).length, 'preview=', text.slice(0, 400).replace(/\n/g, ' '));
		
		try {
			const parsed = JSON.parse(text);
			if (Array.isArray(parsed)) {
				// Add additional check to ensure questions are unique
				const uniqueQuestions = new Set();
				const filteredQuestions = parsed.filter((q: string) => {
					// Normalize question to check for similarity
					const normalizedQuestion = q.toLowerCase().trim();
					if (uniqueQuestions.has(normalizedQuestion)) {
						return false;
					}
					uniqueQuestions.add(normalizedQuestion);
					return true;
				});
				
				return filteredQuestions.map(String).slice(0, count);
			}
		} catch (_) {
			// not JSON
		}

		// Split by lines
		const lines = text.split(/\r?\n/).map((s: string) => s.trim()).filter(Boolean);
		if (lines.length >= count) return lines.slice(0, count);
		return [text].slice(0, count);
	} catch (error) {
		console.error('Error generating questions with OpenAI:', error);
		// Fallback to a different method if OpenAI fails
		return generateFallbackQuestions(role, level, count, questionType);
	}
}

// Fallback question generator in case the API fails
function generateFallbackQuestions(role: string | undefined, level: string | undefined, count: number, questionType: string = 'general'): string[] {
	console.log('Using fallback question generator');
	
	// Base questions that can be adapted to different roles
	const baseQuestions = [
		`Tell me about your experience with ${role || 'your field'} related projects.`,
		`What do you consider your biggest achievement in your ${role || 'professional'} career?`,
		`How do you stay updated with the latest trends in ${role || 'your industry'}?`,
		`Describe a challenging situation you faced in your ${role || 'work'} and how you resolved it.`,
		`What tools or technologies are you most comfortable with in your ${role || 'professional'} work?`,
		`How do you approach problem-solving in your ${role || 'daily'} responsibilities?`,
		`Where do you see the future of ${role || 'your industry'} heading in the next few years?`,
		`How do you handle feedback in your ${role || 'professional'} work?`,
		`What metrics do you use to measure success in your ${role || 'work'} projects?`,
		`How do you collaborate with other team members in your ${role || 'organization'}?`,
		`Describe a time when you had to learn a new skill quickly for a ${role || 'work'} project.`,
		`What's the most complex problem you've solved in your ${role || 'career'}?`,
		`How do you prioritize tasks when working on multiple ${role || 'projects'} simultaneously?`,
		`Tell me about a time you had to make a difficult decision in your ${role || 'professional'} role.`,
		`What aspects of ${role || 'your work'} do you find most challenging?`
	];
	
	// Add type-specific questions
	if (questionType === 'technical') {
		baseQuestions.push(
			`What programming languages or technical tools are you most proficient in?`,
			`Describe your approach to debugging a complex technical issue.`,
			`How do you ensure code quality in your projects?`,
			`Explain a technical concept you recently learned.`,
			`How do you approach system design for scalable applications?`
		);
	} else if (questionType === 'leadership') {
		baseQuestions.push(
			`How do you motivate team members during challenging projects?`,
			`Describe your leadership style and how it has evolved.`,
			`How do you handle conflicts within your team?`,
			`Tell me about a time you had to make an unpopular decision as a leader.`,
			`How do you measure the success of your team?`
		);
	}
	
	// Shuffle the questions to add randomness
	const shuffledQuestions = [...baseQuestions].sort(() => Math.random() - 0.5);
	
	// Take the appropriate number of questions
	return shuffledQuestions.slice(0, count);
}

// GROQ inference (optional). Uses GROQ_API_URL and GROQ_API_KEY from env.
async function generateGroqQuestions(role: string | undefined, level: string | undefined, count: number, questionType: string = 'general', avoid: string[] = []) {
	const apiKey = process.env.GROQ_API_KEY;
	let url = process.env.GROQ_API_URL || '';
	// If user provided key but not URL, try a sensible Groq default endpoint (may vary by account)
	if (!url && apiKey) {
		// common Groq inference endpoint pattern; user can override with GROQ_API_URL
		url = 'https://api.groq.ai/v1/models/groq-1/infer';
	}
	if (!apiKey || !url) throw new Error('Missing GROQ_API_KEY or GROQ_API_URL');

	console.log('[GROQ] calling GROQ API url=', url, 'count=', count);
	const rolePart = role ? `for a ${role}` : '';
	const levelPart = level ? `at ${level} level` : '';
	
	// Add ML context if it's a machine learning question type
	let mlContext = '';
	if (questionType === 'machine-learning') {
		const mlQuestions = [
			...(ML_QUESTIONS.entry || []),
			...(ML_QUESTIONS.mid || []),
			...(ML_QUESTIONS.senior || [])
		];
		if (mlQuestions.length > 0) {
			mlContext = `\n\nHere are some example machine learning interview questions to use as reference:\n${mlQuestions.slice(0, 5).map((q, i) => `${i + 1}. ${q}`).join('\n')}\n\nGenerate similar questions that are:\n- Technical and specific to machine learning concepts\n- Varying in difficulty based on the level\n- Practical and interview-appropriate\n- Clear and well-structured`;
		}
	}
	
	const avoidPart = (avoid && avoid.length) ? `\n\nDo NOT repeat or paraphrase any of the following questions (ignore punctuation/case):\n${avoid.map((s,i)=>`${i+1}. ${s}`).join('\n')}` : '';
	const prompt = `Generate ${count} concise interview questions ${rolePart} ${levelPart}.${mlContext}${avoidPart} Return only a JSON array of strings.`;

	// Many Groq endpoints expect { input: '...' } or { prompt: '...' } — try a couple of common shapes
	const tryBodies = [
		{ input: prompt, max_tokens: 300 },
		{ prompt, max_tokens: 300 },
		{ text: prompt, max_tokens: 300 }
	];

	let lastErr: any = null;
	let text = '';
	for (const body of tryBodies) {
		try {
			const res = await fetch(url, {
				method: 'POST',
				headers: {
					'Authorization': `Bearer ${apiKey}`,
					'Content-Type': 'application/json'
				},
				body: JSON.stringify(body)
			});

			if (!res.ok) {
				const txt = await res.text();
				console.warn('[GROQ] non-OK response', res.status, txt.slice(0, 300));
				lastErr = new Error(`GROQ inference failed: ${res.status} ${txt}`);
				continue;
			}

			text = await res.text();
			console.log('[GROQ] raw response preview=', text.slice(0, 400).replace(/\n/g, ' '));
			break; // got a response
		} catch (e: any) {
			lastErr = e;
			console.warn('[GROQ] request error', e?.message || e);
			continue;
		}
	}

	if (!text) throw lastErr || new Error('GROQ inference returned empty response');

	// Try to parse a JSON array
	try {
		const parsed = JSON.parse(text);
		if (Array.isArray(parsed)) return parsed.map(String).slice(0, count);
		if (parsed && typeof parsed === 'object') {
			// Handle common shapes
			if (Array.isArray((parsed as any).choices) && (parsed as any).choices[0]?.text) {
				const lines = String((parsed as any).choices[0].text).split(/\r?\n/).map((s: string) => s.trim()).filter(Boolean);
				if (lines.length) return lines.slice(0, count);
			}
			if ((parsed as any).generated_text) {
				const lines = String((parsed as any).generated_text).split(/\r?\n/).map((s: string) => s.trim()).filter(Boolean);
				if (lines.length) return lines.slice(0, count);
			}
			if ((parsed as any).result) {
				const s = String((parsed as any).result);
				const lines = s.split(/\r?\n/).map((x: string) => x.trim()).filter(Boolean);
				if (lines.length) return lines.slice(0, count);
			}
		}
	} catch (_) {
		// not JSON
	}

	// fallback split
	const lines = text.split(/\r?\n/).map((s: string) => s.trim()).filter(Boolean);
	if (lines.length >= count) return lines.slice(0, count);
	return [text].slice(0, count).map(String);
}

// Google Generative Language / Studio (Generative API) helper
async function generateGoogleQuestions(role: string | undefined, level: string | undefined, count: number) {
	const apiKey = process.env.GOOGLE_API_KEY;
	const model = process.env.GOOGLE_MODEL || 'models/text-bison-001';
	if (!apiKey) throw new Error('Missing GOOGLE_API_KEY');

	const rolePart = role ? `for a ${role}` : '';
	const levelPart = level ? `at ${level} level` : '';
	const prompt = `Generate ${count} concise interview questions ${rolePart} ${levelPart}. Return only a JSON array of strings.`;

	const url = `https://generativelanguage.googleapis.com/v1beta2/${model}:generateText?key=${encodeURIComponent(apiKey)}`;
	console.log('[Google] calling Generative API url=', url, 'model=', model, 'count=', count);

	const body = {
		prompt: { text: prompt },
		temperature: 0.7,
		maxOutputTokens: 512
	};

	const res = await fetch(url, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(body)
	});

	if (!res.ok) {
		const txt = await res.text();
		console.warn('[Google] non-OK response', res.status, txt.slice(0, 400));
		throw new Error(`Google Generative API failed: ${res.status} ${txt}`);
	}

	const json = await res.json();
	// typical shape: { candidates: [{ content: '...' }], ... }
	const candidate = (json?.candidates && json.candidates[0]?.content) || json?.candidates?.[0]?.output || json?.text || '';
	const text = String(candidate || '').trim();
	console.log('[Google] raw response preview=', text.slice(0, 400).replace(/\n/g, ' '));

	// try parse JSON array
	try {
		const parsed = JSON.parse(text);
		if (Array.isArray(parsed)) return parsed.map(String).slice(0, count);
	} catch (_) {
		// not JSON
	}

	const lines = text.split(/\r?\n/).map((s: string) => s.trim()).filter(Boolean);
	if (lines.length >= count) return lines.slice(0, count);
	return [text].slice(0, count).map(String);
}

async function generateExternalQuestions(role: string | undefined, level: string | undefined, count: number, avoid: string[] = []) {
	const token = process.env.HF_API_TOKEN;
	const model = process.env.HF_MODEL || 'google/flan-t5-small';
	if (!token) throw new Error('Missing HF_API_TOKEN');

	const rolePart = role ? `for a ${role}` : '';
	const levelPart = level ? `at ${level} level` : '';
	const avoidPart = (avoid && avoid.length) ? `\n\nDo NOT repeat or paraphrase any of the following questions (ignore punctuation/case):\n${avoid.map((s,i)=>`${i+1}. ${s}`).join('\n')}` : '';
	const prompt = `Generate ${count} short interview questions ${rolePart} ${levelPart}.${avoidPart} Return only a JSON array of strings.`;

		console.log('[HF] generateExternalQuestions using model=', model, 'count=', count);
		const out = await callHuggingFaceModel(model, token, prompt);
		console.log('[HF] generateExternalQuestions got', out.length, 'items');
	// try to parse first item as JSON array if model returned a JSON string
	const first = out[0] || '';
	try {
		const parsed = JSON.parse(first);
		if (Array.isArray(parsed)) return parsed.map(String).slice(0, count);
	} catch (_) {
		// not JSON
	}

	// If the model returned multiple lines, split into lines and trim
		const lines = first.split(/\r?\n/).map((s: string) => s.trim()).filter(Boolean);
	if (lines.length >= count) return lines.slice(0, count);

	// As a last resort, return what we have
	return out.slice(0, count).map(String);
}

export async function generateUniqueQuestions(input: GenerateQuestionsInput): Promise<string[]> {
	// support both authenticated userId and anonymous clientId for deduplication
	const { userId = '', type = 'behavioral', role = '', level = 'entry', count = 10 } = input;
	const clientId = (input as any).clientId || '';
	const duration = (input as any).duration || '30'; // Default to 30 minutes

	// helper: normalize a question to a fingerprint used for dedupe
	function normalizeText(s: string) {
		return String(s || '')
			.toLowerCase()
			.replace(/[\p{P}\p{S}]/gu, ' ') // remove punctuation/symbols
			.replace(/\s+/g, ' ') // collapse whitespace
			.trim();
	}

	// collect previously asked questions for dedupe (prefer auth userId, fall back to clientId)
	const seen = new Set<string>();
	if (userId || clientId) {
		const qQuery: any = {};
		if (userId) qQuery.userId = userId;
		else if (clientId) qQuery.clientId = clientId;
		const past = await InterviewSession.find(qQuery).select('feedback.question').lean();
		for (const p of past) {
			for (const f of (p as any).feedback || []) {
				if (f.question) seen.add(normalizeText(String(f.question)));
			}
		}

		// Also consult issued questions store to prevent generated repeats
		try {
			const issuedQuery: any = {};
			if (userId) issuedQuery.userId = userId;
			else if (clientId) issuedQuery.clientId = clientId;
			const issued = await IssuedQuestion.find(issuedQuery).select('normalized').lean();
			for (const it of issued) {
				if ((it as any).normalized) seen.add(String((it as any).normalized));
			}
		} catch (e: any) {
			console.warn('IssuedQuestion lookup failed:', e?.message || e);
		}
	}

	const lvl = level === 'entry' ? 'entry' : level === 'mid' ? 'mid' : 'senior';
			const pool = ((QUESTION_TEMPLATES as any)[type]?.[lvl]) ?? (QUESTION_TEMPLATES as any).behavioral.entry;

	// start with unused base templates (normalize when checking seen)
	const unused = (pool as string[]).filter(q => !seen.has(normalizeText(String(q)))).map(q => String(q).trim());

	// if insufficient, generate local AI-like variants
	// Log presence of AI providers for debugging
	const openaiKey = process.env.OPENAI_API_KEY;
	const groqKey = process.env.GROQ_API_KEY;
	const googleKey = process.env.GOOGLE_API_KEY;
	if (groqKey) {
		try {
			const gResults = await generateGroqQuestions(role || undefined, level || undefined, count, type, Array.from(seen));
			const filtered = gResults.map((q: any) => String(q).trim()).filter((q: string) => q && !seen.has(normalizeText(q)));
			if (filtered.length >= count) {
				for (let i = filtered.length - 1; i > 0; i--) {
					const j = Math.floor(Math.random() * (i + 1));
					const tmp = filtered[i]!;
					filtered[i] = filtered[j]!;
					filtered[j] = tmp;
				}
				return filtered.slice(0, count);
			}
			unused.push(...filtered);
		} catch (e: any) {
			console.warn('GROQ generation failed, falling back:', e?.message || e);
		}
	}

	const openAiKey = process.env.OPENAI_API_KEY;
	console.log('[AI] OPENAI_API_KEY present?', !!openAiKey);
	if (openAiKey) {
		try {
			const oaResults = await generateOpenAIQuestions(role || undefined, level || undefined, count, type, Array.from(seen), duration);
			const filtered = oaResults.map((q: any) => String(q).trim()).filter((q: string) => q && !seen.has(normalizeText(q)));
			if (filtered.length >= count) {
				for (let i = filtered.length - 1; i > 0; i--) {
					const j = Math.floor(Math.random() * (i + 1));
					const tmp = filtered[i]!;
					filtered[i] = filtered[j]!;
					filtered[j] = tmp;
				}
				return filtered.slice(0, count);
			}
			unused.push(...filtered);
		} catch (e: any) {
			console.warn('OpenAI generation failed, falling back:', e?.message || e);
		}
	}

	const hfToken = process.env.HF_API_TOKEN;
	if (hfToken) {
		try {
			const hfResults = await generateExternalQuestions(role || undefined, level || undefined, count, Array.from(seen));
			const filtered = hfResults.map((q: any) => String(q).trim()).filter((q: string) => q && !seen.has(normalizeText(q)));
			if (filtered.length >= count) {
				for (let i = filtered.length - 1; i > 0; i--) {
					const j = Math.floor(Math.random() * (i + 1));
					const tmp = filtered[i];
					filtered[i] = filtered[j];
					filtered[j] = tmp;
				}
				return filtered.slice(0, count);
			}
			unused.push(...filtered);
		} catch (e: any) {
			console.warn('HF generation failed, falling back to local generator:', e?.message || e);
		}
	}

	if (unused.length < count) {
		const need = count - unused.length;
		const variants = produceVariants(pool as string[], role || undefined, level || undefined, seen, need);
		unused.push(...variants);
	}

	// Ensure deterministic length but first enforce normalized uniqueness and fuzzy dedupe (avoid paraphrases)
	const uniqueMap = new Map<string, string>();
	const selectedTokenSets: string[][] = [];

	// Build token-sets from seen (previously asked/generated) normalized strings
	const seenTokenSets: string[][] = Array.from(seen).map(s => tokenizeNorm(String(s)));

	for (const q of unused) {
		const n = normalizeText(q);
		if (!n || uniqueMap.has(n)) continue;

		const toks = tokenizeNorm(n);

		// if too similar to any previously seen question (Jaccard >= 0.6), skip
		const similarToSeen = seenTokenSets.some(st => jaccard(toks, st) >= 0.6);
		if (similarToSeen) continue;

		// if too similar to any already selected candidate, skip
		const similarToSelected = selectedTokenSets.some(st => jaccard(toks, st) >= 0.6);
		if (similarToSelected) continue;

		uniqueMap.set(n, q);
		selectedTokenSets.push(toks);
		if (uniqueMap.size >= count) break;
	}
	const out = Array.from(uniqueMap.values());

	// shuffle
	for (let i = out.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		const tmp = out[i]!;
		out[i] = out[j]!;
		out[j] = tmp;
	}

	let final = out.slice(0, count);

	// If nothing survived dedupe (can happen if the 'seen' set is large or
	// fuzzy-dedupe filtered all candidates), ensure we always return generated
	// variants so the client doesn't fall back to the UI's hard-coded defaults.
	// Prefer producing paraphrased/AI-like variants from a broader base.
	if (!final || final.length === 0) {
		console.warn('[AI] generateUniqueQuestions: no candidates after dedupe, generating paraphrased variants');
		// Start with role/level-appropriate pool items
		const poolItems = ((QUESTION_TEMPLATES as any)[type]?.[lvl]) ?? (QUESTION_TEMPLATES as any).behavioral.entry;
		const candidates = (Array.isArray(poolItems) ? poolItems.map(String) : []).filter(Boolean).map(s => s.trim());

		// Include ML questions and other pools to provide richer base material
		const mlFlat = [ ...(ML_QUESTIONS.entry || []), ...(ML_QUESTIONS.mid || []), ...(ML_QUESTIONS.senior || []) ].map(String).filter(Boolean);
		const otherPools: string[] = [];
		try {
			for (const t of Object.keys(QUESTION_TEMPLATES)) {
				const levels = (QUESTION_TEMPLATES as any)[t];
				if (!levels) continue;
				for (const k of Object.keys(levels)) {
					const arr = levels[k];
					if (Array.isArray(arr)) otherPools.push(...arr.map(String));
				}
			}
		} catch (e) {
			// ignore
		}

		const combinedBase = Array.from(new Set([...candidates, ...mlFlat, ...otherPools])).map(s => s.trim()).filter(Boolean);

		// Produce more aggressive paraphrases/variants using the generator helper
		const needed = count;
		const variants = produceVariants(combinedBase, role || undefined, level || undefined, seen, needed);
		if (variants && variants.length > 0) {
			// Deduplicate and take up to count
			const mapped = Array.from(new Set(variants.map(String))).slice(0, count);
			final = mapped;
		} else {
			// As a last fallback, use raw pool items (trimmed) to guarantee a response
			const fill: string[] = [];
			for (const q of candidates) {
				const n = normalizeText(q);
				if (!uniqueMap.has(n)) {
					fill.push(q);
					uniqueMap.set(n, q);
					if (uniqueMap.size >= count) break;
				}
			}
			final = Array.from(uniqueMap.values()).slice(0, count);
		}
	}

	// Persist issued questions (store normalized fingerprints) for clientId or userId to avoid future repeats
	try {
		const toSave = final.map(q => ({
			userId: userId || null,
			clientId: clientId || null,
			question: q,
			normalized: normalizeText(q),
			type,
			role,
			level: lvl
		}));
		if (toSave.length) {
			// insertMany but ignore duplicate normalized index errors
			await IssuedQuestion.insertMany(toSave, { ordered: false }).catch((e: any) => {
				// Duplicate key errors are fine; log others
				if (e && e.code !== 11000) console.warn('IssuedQuestion insertMany warning:', e?.message || e);
			});
		}
	} catch (e: any) {
		console.warn('Failed to persist issued questions:', e?.message || e);
	}

	return final;
}

// Score an answer using OpenAI (preferred). Returns structured analysis matching the client's AnswerAnalysis shape.
export async function scoreAnswerWithOpenAI(question: string, answer: string, expected?: string) {
	const apiKey = process.env.OPENAI_API_KEY;
	const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
	if (!apiKey) throw new Error('Missing OPENAI_API_KEY for scoring');

	// Build a prompt that requests strict JSON output
	const prompt = `You are an expert interview coach. Given a question and a candidate's answer, evaluate the answer and return only a JSON object with the following structure:\n{\n  "score": number,             // 0-100 overall\n  "feedback": {"communication":"...","structure":"...","content":"...","suggestions": ["..."]},\n  "metrics": {"wordCount": number, "speakingTime": number, "fillerWords": number, "confidence": number},\n  "subScores": {"communication": number, "structure": number, "content": number},\n  "highlights": {"strengths": ["..."], "weaknesses": ["..."], "tips": ["..."]}\n}\nDo not include any extra text. Question: ${JSON.stringify(question)}\nAnswer: ${JSON.stringify(answer)}\n${expected ? `Expected: ${JSON.stringify(expected)}` : ''}`;

	const text = await callOpenAIModel(model, apiKey, prompt);
	// Try to parse JSON
	try {
		const parsed = JSON.parse(text);
		return parsed;
	} catch (err) {
		// If the model returned plain text, try to extract a JSON block
		const jsonMatch = text.match(/\{[\s\S]*\}/);
		if (jsonMatch) {
			try { return JSON.parse(jsonMatch[0]); } catch (_) { /* fallthrough */ }
		}
		throw new Error('OpenAI returned non-JSON for scoring');
	}
}

export async function scoreAnswer(question: string, answer: string, expected?: string) {
	// Prefer OpenAI if configured; other providers could be added similarly.
	const openAiKey = process.env.OPENAI_API_KEY;
	if (openAiKey) {
		return await scoreAnswerWithOpenAI(question, answer, expected);
	}
	throw new Error('No AI scoring provider configured');
}

