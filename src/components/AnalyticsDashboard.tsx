import React, { useEffect, useMemo, useState } from 'react';
import { listInterviewSessions } from '@/lib/sessions';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip as ReTooltip, PieChart, Pie, Cell, Legend, CartesianGrid, Tooltip as PieTooltip } from 'recharts';
import AuthDialog from './AuthDialog';

interface SessionItem {
  _id: string;
  type: string;
  level: string;
  role: string;
  duration: number;
  score: number;
  createdAt: string;
}

const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#EF4444', '#06B6D4'];

const formatDateLabel = (iso: string) => {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  } catch {
    return iso;
  }
};

const AnalyticsDashboard: React.FC = () => {
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showDemo, setShowDemo] = useState(false);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setError(null);
    listInterviewSessions()
      .then((data: any[]) => {
        if (!mounted) return;
        // normalize createdAt strings
        const normalized = data.map((s) => ({ ...s, createdAt: s.createdAt || s._createdAt || new Date().toISOString() }));
        setSessions(normalized as SessionItem[]);
      })
      .catch((e) => setError(e?.message || 'Failed to load sessions'))
      .finally(() => mounted && setLoading(false));
    // listen for newly created sessions so dashboard updates in realtime
    const createdHandler = (e: any) => {
      const s = e?.detail;
      if (s) setSessions(prev => [ { ...s, createdAt: s.createdAt || new Date().toISOString() }, ...prev ]);
    };
    window.addEventListener('session:created', createdHandler as EventListener);

    // auth changed handler - re-fetch sessions after login
    const authHandler = () => {
      // trigger a reload
      listInterviewSessions()
        .then((data: any[]) => {
          const normalized = data.map((s) => ({ ...s, createdAt: s.createdAt || s._createdAt || new Date().toISOString() }));
          setSessions(normalized as SessionItem[]);
        })
        .catch(() => {});
    };
    window.addEventListener('auth:changed', authHandler as EventListener);

    return () => {
      mounted = false;
      window.removeEventListener('session:created', createdHandler as EventListener);
      window.removeEventListener('auth:changed', authHandler as EventListener);
    };
  }, []);

  // persist demo toggle
  useEffect(() => {
    try { const v = localStorage.getItem('analytics:demo'); if (v) setShowDemo(v === '1'); } catch(_){}
  }, []);
  useEffect(() => { try { localStorage.setItem('analytics:demo', showDemo ? '1' : '0'); } catch(_){} }, [showDemo]);

  // Demo dataset so analytics can be previewed without real sessions
  const demoSessions: SessionItem[] = useMemo(() => {
    const now = Date.now();
    const days = [14, 12, 9, 6, 4, 2, 0];
    return days.map((d, i) => ({
      _id: `demo-${i}`,
      type: ['Technical', 'Behavioral', 'System Design'][i % 3],
      level: ['junior', 'mid', 'senior'][i % 3],
      role: ['Frontend', 'Backend', 'Fullstack'][i % 3],
      duration: 600 + i * 60,
      score: 60 + i * 5,
      createdAt: new Date(now - d * 24 * 60 * 60 * 1000).toISOString(),
    }));
  }, []);

  const scoresOverTime = useMemo(() => {
    const source = showDemo ? demoSessions : sessions;
    return source
      .slice()
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
      .map((s) => ({ date: formatDateLabel(s.createdAt), score: s.score, type: s.type, role: s.role }));
  }, [sessions, showDemo, demoSessions]);

  const typeDistribution = useMemo(() => {
    const source = showDemo ? demoSessions : sessions;
    const map = new Map<string, number>();
    source.forEach(s => map.set(s.type, (map.get(s.type) || 0) + 1));
    return Array.from(map.entries()).map(([name, value], i) => ({ name, value, color: COLORS[i % COLORS.length] }));
  }, [sessions, showDemo, demoSessions]);

  const avgByLevel = useMemo(() => {
    const source = showDemo ? demoSessions : sessions;
    const map = new Map<string, { sum: number; count: number }>();
    source.forEach(s => {
      const cur = map.get(s.level) || { sum: 0, count: 0 };
      cur.sum += s.score || 0;
      cur.count += 1;
      map.set(s.level, cur);
    });
    return Array.from(map.entries()).map(([level, v], i) => ({ level, avg: Math.round(v.count ? v.sum / v.count : 0), color: COLORS[i % COLORS.length] }));
  }, [sessions, showDemo, demoSessions]);

  return (
    <div className="container mx-auto px-4 py-12">
      <div className="mb-6">
        <h1 className="text-3xl font-bold">Performance Analytics</h1>
        <p className="text-muted-foreground">Visualize your interview history and progress over time</p>
      </div>

      {loading && <div className="text-sm text-muted-foreground">Loading analytics...</div>}

      {error && (
        <div className="space-y-3">
          <div className="text-sm text-destructive">{error}</div>
          {error.toLowerCase().includes('token') && (
            <div className="flex items-center gap-3">
              <AuthDialog trigger={<button className="text-sm underline">Sign in again</button>} />
              <button className="text-sm underline" onClick={() => setShowDemo(true)}>Or view demo analytics</button>
            </div>
          )}
        </div>
      )}

      {!loading && !error && sessions.length === 0 && !showDemo && (
        <div className="text-sm text-muted-foreground">No interview sessions yet. Complete some mock interviews to see analytics here. <button className="ml-2 underline" onClick={() => setShowDemo(true)}>View demo analytics</button></div>
      )}

      {!loading && (sessions.length > 0 || showDemo) && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div className="text-sm text-muted-foreground">Showing: <span className="font-medium">{showDemo ? 'Demo Data' : 'Your Sessions'}</span></div>
            <div className="flex items-center gap-3">
              {!showDemo && <button className="text-sm underline" onClick={() => setShowDemo(true)}>Show demo</button>}
              {showDemo && <button className="text-sm underline" onClick={() => setShowDemo(false)}>Hide demo</button>}
            </div>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Scores Over Time</CardTitle>
                <CardDescription>Track how your overall score changed across sessions</CardDescription>
              </CardHeader>
              <CardContent>
                <div style={{ height: 320 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={scoresOverTime} margin={{ top: 20, right: 16, left: 8, bottom: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.12} />
                      <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                      <ReTooltip formatter={(val: any) => `${val}%`} />
                      <Bar dataKey="score" fill="#3B82F6" radius={[6,6,0,0]} barSize={36} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Interview Type Distribution</CardTitle>
                <CardDescription>Which interview types you've practiced</CardDescription>
              </CardHeader>
              <CardContent>
                <div style={{ height: 240 }} className="flex items-center justify-center">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={typeDistribution} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={46} outerRadius={86} paddingAngle={4}>
                        {typeDistribution.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      {/* Custom tooltip for pie slices to show name, count and percentage */}
                      <PieTooltip
                        content={({ active, payload }) => {
                          if (!active || !payload || !payload.length) return null;
                          const p = payload[0];
                          const name = p.name ?? p.payload?.name;
                          const value = p.value ?? p.payload?.value ?? 0;
                          const total = typeDistribution.reduce((s, e) => s + (e.value || 0), 0) || 1;
                          const percent = Math.round((value / total) * 100);
                          return (
                            <div className="bg-white border border-gray-200 rounded shadow-sm px-3 py-2 text-sm">
                              <div className="font-medium">{name}</div>
                              <div className="text-muted-foreground">{value} sessions • {percent}%</div>
                            </div>
                          );
                        }}
                      />
                      <Legend verticalAlign="bottom" height={36} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Average Score by Experience</CardTitle>
                <CardDescription>See which experience band scores higher</CardDescription>
              </CardHeader>
              <CardContent>
                <div style={{ height: 220 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={avgByLevel} margin={{ top: 12, right: 12, left: 8, bottom: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.08} />
                      <XAxis dataKey="level" tick={{ fontSize: 12 }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                      <ReTooltip formatter={(val: any) => `${val}%`} />
                      <Bar dataKey="avg" fill="#10B981" radius={[6,6,0,0]} barSize={40}>
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Latest Sessions</CardTitle>
                <CardDescription>Quick glance at most recent activity</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {(showDemo ? demoSessions : sessions)
                    .slice()
                    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
                    .slice(0, 5)
                    .map((s) => (
                      <div key={s._id} className="flex items-center justify-between">
                        <div className="text-sm">
                          <div className="font-medium">{s.type} • {s.role}</div>
                          <div className="text-muted-foreground text-xs">{formatDateLabel(s.createdAt)}</div>
                        </div>
                        <div className="text-lg font-semibold">{s.score}%</div>
                      </div>
                    ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
};

export default AnalyticsDashboard;
