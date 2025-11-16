const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

export interface ApiResponse<T> {
	data: T;
	status: number;
}

function getAuthToken(): string | null {
	try {
		return localStorage.getItem('intervyou_token');
	} catch {
		return null;
	}
}

// internal helper to perform fetch with timeout
async function fetchWithTimeout(input: RequestInfo, init: RequestInit = {}, timeoutMs = 10000) {
	const controller = new AbortController();
	const id = setTimeout(() => controller.abort(), timeoutMs);
	try {
		const res = await fetch(input, { ...init, signal: controller.signal });
		return res;
	} catch (err: any) {
		if (err.name === 'AbortError') throw new Error('Request timed out');
		throw err;
	} finally {
		clearTimeout(id);
	}
}

export async function apiGet<T>(path: string): Promise<ApiResponse<T>> {
	let res: Response;
	try {
		res = await fetchWithTimeout(`${API_BASE_URL}${path}`, {
			headers: {
				'Content-Type': 'application/json',
				...(getAuthToken() ? { Authorization: `Bearer ${getAuthToken()}` } : {}),
			},
		});
	} catch (err: any) {
		// Surface network/timeouts as thrown errors with readable messages
		throw new Error(err?.message || 'Network error');
	}

	let data: any;
	try {
		data = await res.json();
	} catch {
		throw new Error('Invalid JSON response from server');
	}

	if (!res.ok) throw new Error(data?.message || 'Request failed');
	return { data, status: res.status };
}

export async function apiPost<T>(path: string, body: unknown): Promise<ApiResponse<T>> {
	let res: Response;
	try {
		res = await fetchWithTimeout(`${API_BASE_URL}${path}`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				...(getAuthToken() ? { Authorization: `Bearer ${getAuthToken()}` } : {}),
			},
			body: JSON.stringify(body),
		});
	} catch (err: any) {
		throw new Error(err?.message || 'Network error');
	}

	let data: any;
	try {
		data = await res.json();
	} catch {
		throw new Error('Invalid JSON response from server');
	}

	if (!res.ok) throw new Error(data?.message || 'Request failed');
	return { data, status: res.status };
}

export async function apiDelete<T>(path: string): Promise<ApiResponse<T>> {
	const res = await fetch(`${API_BASE_URL}${path}`, {
		method: 'DELETE',
		headers: {
			'Content-Type': 'application/json',
			...(getAuthToken() ? { Authorization: `Bearer ${getAuthToken()}` } : {}),
		},
	});
	const data = await res.json();
	if (!res.ok) throw new Error(data?.message || 'Request failed');
	return { data, status: res.status };
}

export function setAuthToken(token: string | null) {
	try {
		if (token) localStorage.setItem('intervyou_token', token);
		else localStorage.removeItem('intervyou_token');
	} catch {
		// ignore
	}
}

