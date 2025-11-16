import { apiPost } from './api';

export function getOrCreateAnonymousId() {
	try {
		const key = 'intervyou_anon_id';
		let id = localStorage.getItem(key);
		if (id) return id;
		id = 'anon_' + Math.random().toString(36).slice(2, 10);
		localStorage.setItem(key, id);
		return id;
	} catch {
		return '';
	}
}

export async function fetchAiQuestions(params: { type: string; role: string; level: string; count?: number; duration?: string }) {
	const anonId = getOrCreateAnonymousId();
	// pass an explicit clientId for anonymous deduplication on the server
	const payload = { ...params, clientId: anonId };
	const { data } = await apiPost<{ questions: string[] }>("/ai/generate-questions", payload);
	return data.questions;
}

