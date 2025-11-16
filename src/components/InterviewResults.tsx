import React, { useMemo, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { 
  Trophy, TrendingUp, Clock, Star, CheckCircle, AlertCircle, 
  RotateCcw, Download, Share2, Home, BarChart3 
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip as ReTooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend,
  CartesianGrid, LabelList
} from 'recharts';
import html2canvas from 'html2canvas';

interface InterviewResultsProps {
  results: {
    score: number;
    feedback: Array<{
      question: string;
      answer: string;
      score: number;
      feedback: string;
      analysis?: {
        feedback: {
          communication: string;
          structure: string;
          content: string;
          suggestions: string[];
        };
        metrics: {
          wordCount: number;
          speakingTime: number;
          fillerWords: number;
          confidence: number;
        };
        subScores?: {
          communication: number;
          structure: number;
          content: number;
        };
        highlights?: {
          strengths?: string[];
          weaknesses?: string[];
          tips?: string[];
        };
      };
    }>;
    duration: number;
    strengths: string[];
    improvements: string[];
  };
  onRetakeInterview: () => void;
  onGoHome: () => void;
  onNavigate?: (section: string) => void;
}

const InterviewResults = ({ results, onRetakeInterview, onGoHome, onNavigate }: InterviewResultsProps) => {
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getScoreColor = (score: number) => {
    if (score >= 85) return 'text-success';
    if (score >= 70) return 'text-warning';
    return 'text-destructive';
  };

  const getScoreBadge = (score: number) => {
    if (score >= 90) return { label: 'Excellent', variant: 'default' as const };
    if (score >= 80) return { label: 'Good', variant: 'secondary' as const };
    if (score >= 70) return { label: 'Average', variant: 'outline' as const };
    return { label: 'Needs Work', variant: 'destructive' as const };
  };

  const getScoreHex = (score: number) => {
    if (score >= 85) return '#10B981'; // green
    if (score >= 70) return '#F59E0B'; // amber
    return '#EF4444'; // red
  };

  const averageSubscore = (results: InterviewResultsProps['results'], key: 'communication' | 'structure' | 'content') => {
    const values: number[] = results.feedback.map(f => (f.analysis?.subScores ? (f.analysis.subScores as any)[key] : null)).filter(Boolean) as number[];
    if (values.length === 0) return 0;
    return Math.round(values.reduce((s, v) => s + v, 0) / values.length);
  };

  const aggregateTips = (results: InterviewResultsProps['results']) => {
    const tipsSet = new Set<string>();
    results.feedback.forEach(f => {
      const suggestions = f.analysis?.highlights?.tips || [];
      suggestions.forEach(s => tipsSet.add(s));
    });
    return Array.from(tipsSet).slice(0, 10);
  };

  const dashboardRef = useRef<HTMLDivElement | null>(null);

  const pieData = [
    { name: 'Communication', value: averageSubscore(results, 'communication'), color: '#10B981' },
    { name: 'Structure', value: averageSubscore(results, 'structure'), color: '#3B82F6' },
    { name: 'Content', value: averageSubscore(results, 'content'), color: '#8B5CF6' }
  ];
  const questionPieData = results.feedback.map((f, i) => ({ name: `Q${i + 1}`, value: f.score, color: getScoreHex(f.score) }));
  const avgScore = results.feedback.length ? Math.round(results.feedback.reduce((s, f) => s + f.score, 0) / results.feedback.length) : 0;
  const pieTotal = pieData.reduce((s, p) => s + (p.value || 0), 0) || 1;
  const isPieEmpty = pieData.every(p => !p.value) || questionPieData.every(q => !q.value);

  const downloadDashboard = async () => {
    if (!dashboardRef.current) return;
    const canvas = await html2canvas(dashboardRef.current, { scale: 2 });
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = 'interview-results.png';
    a.click();
  };

  const shareDashboard = async () => {
    if (!dashboardRef.current) return;
    try {
      const canvas = await html2canvas(dashboardRef.current, { scale: 2 });
      // prefer Web Share API when available
      if (navigator.canShare && navigator.canShare()) {
        const blob = await new Promise<Blob | null>((res) => canvas.toBlob(b => res(b), 'image/png'));
        if (blob) {
          const file = new File([blob], 'interview-results.png', { type: 'image/png' });
          await (navigator as any).share({ files: [file], title: 'My Interview Results', text: `Score: ${results.score}/100` });
          return;
        }
      }

      // fallback: copy image to clipboard (supported in secure contexts) or open in new tab
      if (navigator.clipboard && (navigator.clipboard as any).write) {
        const blob = await new Promise<Blob | null>((res) => canvas.toBlob(b => res(b), 'image/png'));
        if (blob) {
          const item = new ClipboardItem({ 'image/png': blob });
          await (navigator.clipboard as any).write([item]);
          alert('Results image copied to clipboard. Paste it into chat or email.');
          return;
        }
      }

      // final fallback: open the image in a new tab so user can save/share manually
      const url = canvas.toDataURL('image/png');
      const w = window.open();
      if (w) {
        w.document.write(`<img src="${url}" alt="Interview Results"/>`);
      } else {
        // as a last resort copy the image data URL
        await navigator.clipboard?.writeText(url);
        alert('Unable to open new tab; image data URL copied to clipboard.');
      }
    } catch (err) {
      // safe fallback: copy textual share data
      try {
        await navigator.clipboard?.writeText(`I scored ${results.score}/100 on my mock interview.`);
        alert('Share text copied to clipboard.');
      } catch (e) {
        alert('Unable to share results on this browser.');
      }
    }
  };

  return (
    <div className="container mx-auto px-4 py-12">
      <div className="max-w-6xl mx-auto space-y-8" ref={dashboardRef}>
        {/* Header */}
        <div className="text-center space-y-4">
          <div className="flex justify-center">
            <div className="w-16 h-16 bg-gradient-to-br from-primary/20 to-primary/10 rounded-full flex items-center justify-center">
              <Trophy className="h-8 w-8 text-primary-foreground" />
            </div>
          </div>
          <h1 className="text-2xl font-semibold">Interview Complete</h1>
          <p className="text-sm text-muted-foreground">Summary dashboard with insights and visual breakdown</p>
        </div>
        {/* Top row: score card + charts */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          <Card className="md:col-span-3">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Star className="h-4 w-4" />
                Overall Score
              </CardTitle>
            </CardHeader>
            <CardContent className="text-center py-6">
              {results.score === 0 ? (
                <div className="flex flex-col items-center gap-3">
                  <div className="relative w-40 h-40">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={[{ name: 'score', value: 0 }, { name: 'remaining', value: 100 }]}
                          dataKey="value"
                          cx="50%"
                          cy="50%"
                          innerRadius={48}
                          outerRadius={72}
                          startAngle={90}
                          endAngle={-270}
                          paddingAngle={2}
                        >
                          <Cell key="cell-score" fill="#ef4444" />
                          <Cell key="cell-remain" fill="#e5e7eb" />
                        </Pie>
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <div className="text-3xl font-bold text-destructive">0</div>
                    </div>
                  </div>
                  <div className="text-xs text-muted-foreground">No answers submitted — score is 0</div>
                  <Badge variant={getScoreBadge(results.score).variant} className="text-xs px-2 py-1">
                    {getScoreBadge(results.score).label}
                  </Badge>
                </div>
              ) : (
                <>
                  <div className={`text-4xl font-bold ${getScoreColor(results.score)}`}>{results.score}</div>
                  <div className="text-xs text-muted-foreground mt-1">out of 100</div>
                  <div className="mt-2">
                    <Badge variant={getScoreBadge(results.score).variant} className="text-xs px-2 py-1">
                      {getScoreBadge(results.score).label}
                    </Badge>
                  </div>
                </>
              )}

              <div className="mt-3 grid grid-cols-2 gap-4 text-xs text-muted-foreground">
                <div>
                  <div className="font-medium">Duration</div>
                  <div className="text-sm">{formatTime(results.duration)}</div>
                </div>
                <div>
                  <div className="font-medium">Questions</div>
                  <div className="text-sm">{results.feedback.length}</div>
                </div>
              </div>
            </CardContent>
          </Card>
          {/* removed top strengths/improvements column - moved lower for clearer layout */}

          {/* Detailed Feedback + Charts */}
          <Card className="md:col-span-8">
            <CardHeader>
              <CardTitle>Question-by-Question Analysis</CardTitle>
              <CardDescription>Detailed feedback for each response</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Charts - larger, cleaner, and balanced */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-4">
                <div className="p-4 rounded-lg bg-card border border-border shadow-sm">
                  <h4 className="font-semibold mb-3 text-lg">Scores per Question</h4>
                  <div className="w-full h-80">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={results.feedback.map((f, i) => ({ name: `Q${i + 1}`, score: f.score }))}
                        margin={{ top: 16, right: 12, left: 0, bottom: 12 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.25} />
                        <XAxis dataKey="name" tick={{ fontSize: 13 }} axisLine={false} tickLine={false} />
                        <YAxis domain={[0, 100]} tick={{ fontSize: 13 }} axisLine={false} tickLine={false} />
                        <ReTooltip formatter={(value: any) => `${value}%`} />
                        <Bar dataKey="score" fill="#3B82F6" radius={[6,6,0,0]} barSize={36}>
                          <LabelList dataKey="score" position="top" formatter={(val: any) => `${val}%`} />
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                    {results.feedback.length === 0 && (
                      <div className="mt-4 text-center text-sm text-muted-foreground">No question scores available</div>
                    )}
                  </div>
                </div>

                <div className="p-4 rounded-lg bg-card border border-border shadow-sm flex flex-col">
                  <h4 className="font-semibold mb-3 text-lg">Feedback Composition</h4>
                  <div className="w-full grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
                    <div className="lg:col-span-2">
                      <div className="w-full h-56 overflow-hidden flex items-center">
                        {isPieEmpty ? (
                          <div className="w-full h-full flex flex-col items-center justify-center text-center text-sm text-muted-foreground">
                            <div className="w-24 h-24 rounded-full border-8 border-gray-200 flex items-center justify-center mb-3" />
                            <div>No breakdown available</div>
                          </div>
                        ) : (
                          <div className="w-full">
                            <div className="grid gap-3">
                              {pieData.map((p, i) => (
                                <div key={i} className="flex items-center gap-3">
                                  <div style={{ background: p.color }} className="w-3 h-3 rounded" />
                                  <div className="flex-1">
                                    <div className="flex justify-between items-center">
                                      <div className="font-medium text-sm">{p.name}</div>
                                      <div className="text-sm text-muted-foreground">{p.value}%</div>
                                    </div>
                                    <div className="w-full bg-muted h-2 rounded mt-1 overflow-hidden">
                                      <div style={{ width: `${Math.min(100, p.value)}%`, background: p.color }} className="h-2" />
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col items-center justify-center">
                      <div className="w-36 h-36">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={[{ name: 'score', value: results.score }, { name: 'remaining', value: Math.max(0, 100 - results.score) }]}
                              dataKey="value"
                              cx="50%"
                              cy="50%"
                              innerRadius={36}
                              outerRadius={56}
                              startAngle={90}
                              endAngle={-270}
                              paddingAngle={2}
                            >
                              <Cell key="cell-score" fill={getScoreHex(results.score)} />
                              <Cell key="cell-remain" fill="#E5E7EB" />
                            </Pie>
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                      <div className="mt-2 text-sm text-muted-foreground">Overall Score</div>
                      <div className={`text-xl font-semibold ${getScoreColor(results.score)}`}>{results.score}%</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Feedback list - scroll this area only so charts remain visible */}
              <div className="space-y-3 max-h-[46vh] overflow-y-auto">
                {results.feedback.length === 0 && (
                  <div className="p-6 rounded-lg bg-muted/50 text-center text-sm text-muted-foreground">No feedback available for this session.</div>
                )}

                {results.feedback.map((item, index) => (
                  <div key={index} className="p-4 rounded-lg bg-card border border-border shadow-sm">
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-medium">Question {index + 1}</div>
                        <div className="text-sm text-muted-foreground truncate mt-1">{item.question}</div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="w-32">
                          <Progress value={item.score} className="w-full" />
                        </div>
                        <div className={`text-sm font-semibold ${getScoreColor(item.score)}`}>{item.score}%</div>
                      </div>
                    </div>

                    <div className="mt-3 space-y-3">
                      <div className="text-sm bg-muted p-3 rounded">{item.feedback || 'No feedback provided.'}</div>

                      {item.analysis && (
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                          <div className="md:col-span-2 grid grid-cols-2 gap-2">
                            <div className="text-center p-2 bg-background rounded">
                              <div className="font-semibold">{item.analysis.metrics.wordCount}</div>
                              <div className="text-muted-foreground">Words</div>
                            </div>
                            <div className="text-center p-2 bg-background rounded">
                              <div className="font-semibold">{item.analysis.metrics.speakingTime}s</div>
                              <div className="text-muted-foreground">Speaking Time</div>
                            </div>
                            <div className="text-center p-2 bg-background rounded">
                              <div className="font-semibold">{item.analysis.metrics.fillerWords}</div>
                              <div className="text-muted-foreground">Filler Words</div>
                            </div>
                            <div className="text-center p-2 bg-background rounded">
                              <div className="font-semibold">{item.analysis.metrics.confidence}%</div>
                              <div className="text-muted-foreground">Relevance</div>
                            </div>
                          </div>

                          <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-3 gap-3">
                            <div className="p-2 bg-green-50 border border-green-200 rounded text-sm">
                              <div className="font-medium text-green-800">Communication</div>
                              <div className="text-muted-foreground mt-1 text-sm">{item.analysis.feedback.communication}</div>
                            </div>
                            <div className="p-2 bg-blue-50 border border-blue-200 rounded text-sm">
                              <div className="font-medium text-blue-800">Structure</div>
                              <div className="text-muted-foreground mt-1 text-sm">{item.analysis.feedback.structure}</div>
                            </div>
                            <div className="p-2 bg-purple-50 border border-purple-200 rounded text-sm">
                              <div className="font-medium text-purple-800">Content</div>
                              <div className="text-muted-foreground mt-1 text-sm">{item.analysis.feedback.content}</div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Aggregated tips and next steps */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Top Actionable Tips</CardTitle>
              <CardDescription>Personalized improvements from this session</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-sm">
                {aggregateTips(results).map((tip, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <div className="w-2 h-2 bg-yellow-500 rounded-full mt-2 flex-shrink-0" />
                    <div>{tip}</div>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Strengths</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-sm">
                {results.strengths.map((s, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <div className="w-2 h-2 bg-success rounded-full mt-2 flex-shrink-0" />
                    <div>{s}</div>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Areas to Improve</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-sm">
                {results.improvements.map((s, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <div className="w-2 h-2 bg-warning rounded-full mt-2 flex-shrink-0" />
                    <div>{s}</div>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Button variant="outline" onClick={onGoHome} className="gap-2">
            <Home className="h-4 w-4" />
            Back to Home
          </Button>
          <Button variant="secondary" className="gap-2" onClick={downloadDashboard}>
            <Download className="h-4 w-4" />
            Download Report
          </Button>
          <Button variant="ghost" className="gap-2" onClick={shareDashboard} title="Share results">
            <Share2 className="h-4 w-4" />
            Share Results
          </Button>
          <Button variant="hero" onClick={onRetakeInterview} className="gap-2">
            <RotateCcw className="h-4 w-4" />
            Practice Again
          </Button>
        </div>

        
      </div>
    </div>
  );
};

export default InterviewResults;