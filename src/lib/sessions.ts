import { apiGet, apiPost, apiDelete } from './api';

export interface InterviewConfigDto {
	type: string; // behavioral/technical/leadership
	role: string;
	experience: string; // junior/mid/senior (maps to level)
	duration: string; // minutes as string in UI
	focus: string[];
}

export interface InterviewResultsDto {
	score: number;
	feedback: Array<{ question: string; answer: string; score?: number; feedback?: string }>;
	duration: number; // seconds in UI
	strengths: string[];
	improvements: string[];
}

// Local storage fallback utilities
const LOCAL_KEY = 'intervyou_sessions_local';

type LocalSession = {
  _id: string;
  type: string;
  level: string;
  role: string;
  duration: number;
  score: number;
  feedback: Array<{ question: string; answer?: string; feedback?: string; score?: number }>;
  strengths: string[];
  improvements: string[];
  createdAt: string; // ISO
  _local?: true;
};

function readLocalSessions(): LocalSession[] {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (!raw) return [];
    const items = JSON.parse(raw);
    if (!Array.isArray(items)) return [];
    return items as LocalSession[];
  } catch {
    return [];
  }
}

function writeLocalSessions(items: LocalSession[]) {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(items));
  } catch {
    // ignore storage errors
  }
}

function createLocalSessionId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `local-${Date.now()}-${rand}`;
}

export async function saveInterviewSession(config: InterviewConfigDto, results: InterviewResultsDto) {
    const payload = {
        type: config.type,
        level: config.experience,
        role: config.role,
        duration: results.duration, // seconds
        score: results.score,
        feedback: results.feedback.map(f => ({ question: f.question, answer: f.answer, feedback: f.feedback, score: f.score })),
        strengths: results.strengths,
        improvements: results.improvements,
    };
  try {
    const { data } = await apiPost<any>('/sessions', payload);
    // attempt to ensure we dispatch the full session object
    try {
      let full = data as any;
            const id = (data && ((data as any)._id || (data as any).id));
      if (id) {
        try {
          // try to fetch the full session from server (may include computed fields)
          const fetched = await getInterviewSession(id);
          if (fetched) full = fetched;
        } catch {
          // ignore fetch failures and fall back to returned data
        }
      }
      if (typeof window !== 'undefined' && window?.dispatchEvent) {
        window.dispatchEvent(new CustomEvent('session:created', { detail: full }));
      }
      // also store a cached copy locally so listInterviewSessions can return it
      try {
        const existing = readLocalSessions();
        const normalized = { _id: (full && ((full as any)._id || (full as any).id)) || createLocalSessionId(), type: full.type, level: full.level, role: full.role, duration: full.duration, score: full.score, feedback: full.feedback || [], strengths: full.strengths || [], improvements: full.improvements || [], createdAt: full.createdAt || new Date().toISOString() } as LocalSession;
        // avoid duplicate
        const deduped = [normalized, ...existing.filter(s => s._id !== normalized._id)].slice(0, 200);
        writeLocalSessions(deduped);
      } catch (_) {}
    } catch (_) {}
    return data as any;
    } catch (err) {
        // Fallback to local persistence when not authenticated or offline
        const local: LocalSession = {
            _id: createLocalSessionId(),
            type: payload.type,
            level: payload.level,
            role: payload.role,
            duration: payload.duration,
            score: payload.score,
            feedback: payload.feedback,
            strengths: payload.strengths,
            improvements: payload.improvements,
            createdAt: new Date().toISOString(),
            _local: true,
        };
        const existing = readLocalSessions();
        const updated = [local, ...existing].slice(0, 200); // keep a sane cap
        writeLocalSessions(updated);
        try {
            if (typeof window !== 'undefined' && window?.dispatchEvent) {
                window.dispatchEvent(new CustomEvent('session:created', { detail: local }));
            }
        } catch (_) {}
        return local as any;
    }
}

export async function listInterviewSessions() {
    try {
    const { data } = await apiGet('/sessions');
    // merge local cache to ensure recently created local/server sessions are visible
    try {
      const local = readLocalSessions();
      if (!Array.isArray(data)) return data as any[];
      const byId = new Map<string, any>();
      // server data first
      (data as any[]).forEach((d) => { if (d && (d._id || d.id)) byId.set((d._id || d.id), d); });
      // then local entries (they may be newer) - overwrite if different
      local.forEach((l) => { if (l && l._id) byId.set(l._id, l); });
      return Array.from(byId.values()) as any[];
    } catch {
      return data as any[];
    }
    } catch {
        // Offline/unauthenticated: return locally saved sessions
        return readLocalSessions();
    }
}

export async function deleteInterviewSession(id: string) {
    try {
        const { data } = await apiDelete(`/sessions/${id}`);
        return data as { ok: boolean };
    } catch {
        // Remove from local store if present
        const existing = readLocalSessions();
        const next = existing.filter(s => s._id !== id);
        writeLocalSessions(next);
        return { ok: true } as { ok: boolean };
    }
}

export async function getInterviewSession(id: string) {
  try {
    const { data } = await apiGet(`/sessions/${id}`);
    return data as any;
  } catch {
    const local = readLocalSessions().find(s => s._id === id);
    if (!local) throw new Error('Session not found');
    return local as any;
  }
}
