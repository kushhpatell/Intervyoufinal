import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { 
  Brain, MessageSquare, Clock, TrendingUp, 
  AlertCircle, CheckCircle, Lightbulb, Target 
} from 'lucide-react';

interface AnswerAnalysis {
  question: string;
  answer: string;
  score: number;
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
    strengths: string[];
    weaknesses: string[];
    tips: string[];
  };
}

interface AnswerAnalyzerProps {
  question: string;
  answer: string;
  onAnalysisComplete: (analysis: AnswerAnalysis) => void;
  // optional expected/correct answer to evaluate against
  expectedAnswer?: string;
}

const AnswerAnalyzer = ({ question, answer, onAnalysisComplete, expectedAnswer }: AnswerAnalyzerProps) => {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<AnswerAnalysis | null>(null);
  const [showDemo, setShowDemo] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  // When showDemo becomes true, try to play the video programmatically.
  useEffect(() => {
    if (showDemo && videoRef.current) {
      // Attempt to play; ignore promise rejection (browser autoplay policies)
      const p = videoRef.current.play();
      if (p && typeof p.then === 'function') {
        p.catch(() => {
          // Autoplay may be blocked; do nothing — user can still press play manually
        });
      }
    }

    // If hiding the demo, pause and reset to start
    if (!showDemo && videoRef.current) {
      try {
        videoRef.current.pause();
        videoRef.current.currentTime = 0;
      } catch (e) {
        // ignore
      }
    }
  }, [showDemo]);

  useEffect(() => {
    if (answer.trim()) {
      analyzeAnswer();
    }
  }, [answer]);

  const analyzeAnswer = async () => {
    setIsAnalyzing(true);
    // Try server-side AI scoring first (more accurate). Fall back to local heuristics on failure.
    try {
      const { apiPost } = await import('@/lib/api');
      const resp = await apiPost<any>('/ai/score-answer', { question, answer, expected: expectedAnswer });
      const serverResult = resp.data;
      // Normalize serverResult to AnswerAnalysis shape using shared helper
      const { normalizeServerResult } = await import('@/lib/answerAnalysis');
      const normalized = normalizeServerResult(serverResult, question, answer);

      // --- Strict local validation to avoid false positive scoring ---
      // Compute lightweight local heuristics (don't rely solely on server)
      const localWords = answer.split(/\s+/).filter(Boolean);
      const localWordCount = localWords.length;
      const localAlphaWords = localWords.filter(w => /[a-zA-Z]/.test(w)).length;
      const localVowelWords = localWords.filter(w => /[aeiou]/i.test(w)).length;
      const nonAlphaRatio = localWordCount > 0 ? (localWordCount - localAlphaWords) / localWordCount : 0;
      const vowelRatio = localWordCount > 0 ? localVowelWords / localWordCount : 0;
      const looksLikeGibberishLocal = (
        localWordCount === 0 ||
        (localWordCount < 3 && (nonAlphaRatio > 0 || vowelRatio < 0.35)) ||
        nonAlphaRatio > 0.6 ||
        vowelRatio < 0.35 ||
        (extractKeywords(answer).length === 0 && localWordCount < 6)
      );

      const expectedMatchLocal = (expectedAnswer && expectedAnswer.trim()) ?
        calculateKeywordMatch(extractKeywords(expectedAnswer), extractKeywords(answer)) : null;

      // If server confidence is low, or local heuristics indicate gibberish, or expected match is very low,
      // override server score to 0 to avoid giving positive marks for wrong/random text.
      const serverConfidence = normalized.metrics?.confidence || 0;
      if (looksLikeGibberishLocal || serverConfidence < 25 || (expectedMatchLocal !== null && expectedMatchLocal < 30)) {
        const feedback = generateFeedback(0, expectedMatchLocal ?? calculateKeywordMatch(extractKeywords(question), extractKeywords(answer)), analyzeStructure(answer), normalized.metrics.fillerWords || 0, localWordCount);

        normalized.score = 0;
        normalized.feedback = feedback;
        normalized.subScores = {
          communication: Math.round(Math.max(0, Math.min(100, 100 - (normalized.metrics.fillerWords || 0) * 5))),
          structure: Math.round(Math.max(0, Math.min(100, analyzeStructure(answer)))),
          content: expectedMatchLocal !== null ? Math.round(Math.max(0, Math.min(100, expectedMatchLocal))) : 0
        };
        normalized.metrics.wordCount = localWordCount;
        normalized.metrics.confidence = Math.round(expectedMatchLocal ?? calculateKeywordMatch(extractKeywords(question), extractKeywords(answer)));
      }

      setAnalysis(normalized);
      onAnalysisComplete(normalized);
    } catch (err) {
      // fallback to local analyzer
      const { performNLPAnalysis } = await import('@/lib/answerAnalysis');
      const analysisResult = performNLPAnalysis(question, answer, expectedAnswer);
      setAnalysis(analysisResult);
      onAnalysisComplete(analysisResult);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const performNLPAnalysis = (question: string, answer: string, expected?: string): AnswerAnalysis => {
    const rawWords = answer.split(/\s+/).filter(Boolean);
    const words = rawWords.map(w => w.toLowerCase());
    const wordCount = words.length;

    // Calculate speaking time (average 150 words per minute)
    const speakingTime = Math.round((wordCount / 150) * 60);

    // Detect filler words
    const fillerWords = ['um', 'uh', 'like', 'you know', 'basically', 'actually', 'sort of', 'kind of'];
    const fillerCount = words.filter(word => fillerWords.includes(word)).length;

    // Basic heuristics to detect gibberish/random answers
    const alphaWords = words.filter(w => /[a-zA-Z]/.test(w));
    const vowelWords = words.filter(w => /[aeiou]/i.test(w));
    const shortWords = words.filter(w => w.length <= 2).length;
    const nonAlphaRatio = wordCount > 0 ? (wordCount - alphaWords.length) / wordCount : 0;
    const vowelRatio = wordCount > 0 ? vowelWords.length / wordCount : 0;

    // Analyze content relevance
    const questionKeywords = extractKeywords(question);
    const answerKeywords = extractKeywords(answer);
    const keywordMatch = calculateKeywordMatch(questionKeywords, answerKeywords);

    // If an expected answer is provided, calculate similarity to expected answer instead
    let expectedMatch: number | null = null;
    if (expected && expected.trim()) {
      const expectedKeywords = extractKeywords(expected);
      expectedMatch = calculateKeywordMatch(expectedKeywords, answerKeywords);
    }

    // Analyze structure (STAR method detection)
    const structureScore = analyzeStructure(answer);

    // Strong sanity checks: treat extremely short, non-alphabetic, or irrelevant answers as no-answer/gibberish
    const looksLikeGibberish = (
      wordCount === 0 ||
      wordCount < 3 && (keywordMatch < 30 && (expectedMatch === null || expectedMatch < 30)) ||
      nonAlphaRatio > 0.6 ||
      vowelRatio < 0.35 ||
      (answerKeywords.length === 0 && wordCount < 6)
    );

    // If expected answer is provided we require relevance-first scoring (expectedMatch is primary)
    if (expectedMatch !== null) {
      // Near-perfect expected matches get full marks
      if (expectedMatch >= 95 && !looksLikeGibberish) {
        const communicationScore = Math.round(Math.max(0, Math.min(100, 100 - fillerCount * 5)));
        const structureScoreRounded = Math.round(Math.max(0, Math.min(100, structureScore)));
        const contentScore = 100;
        return {
          question,
          answer,
          score: 100,
          feedback: generateFeedback(100, expectedMatch, structureScore, fillerCount, wordCount),
          metrics: { wordCount, speakingTime, fillerWords: fillerCount, confidence: Math.round(expectedMatch) },
          subScores: { communication: communicationScore, structure: structureScoreRounded, content: contentScore },
          highlights: generateHighlights(communicationScore, structureScoreRounded, contentScore, generateFeedback(100, expectedMatch, structureScore, fillerCount, wordCount).suggestions)
        };
      }

      // If expected match is very low or answer looks like gibberish, give zero
      if (expectedMatch < 30 || looksLikeGibberish) {
        const communicationScore = Math.round(Math.max(0, Math.min(100, 100 - fillerCount * 5)));
        const structureScoreRounded = Math.round(Math.max(0, Math.min(100, structureScore)));
        const contentScore = Math.round(Math.max(0, Math.min(100, expectedMatch)));
        return {
          question,
          answer,
          score: 0,
          feedback: generateFeedback(0, expectedMatch, structureScore, fillerCount, wordCount),
          metrics: { wordCount, speakingTime, fillerWords: fillerCount, confidence: Math.round(expectedMatch) },
          subScores: { communication: communicationScore, structure: structureScoreRounded, content: contentScore },
          highlights: generateHighlights(communicationScore, structureScoreRounded, contentScore, generateFeedback(0, expectedMatch, structureScore, fillerCount, wordCount).suggestions)
        };
      }

      // Relevance-first interpolation: expectedMatch is weighted heavily
      const score = Math.min(100, Math.max(0,
        expectedMatch * 0.8 +
        structureScore * 0.12 +
        Math.max(0, 100 - fillerCount * 5) * 0.08
      ));

      const communicationScore = Math.round(Math.max(0, Math.min(100, 100 - fillerCount * 5)));
      const contentScore = Math.round(Math.max(0, Math.min(100, expectedMatch)));
      const structureScoreRounded = Math.round(Math.max(0, Math.min(100, structureScore)));

      return {
        question,
        answer,
        score: Math.round(score),
        feedback: generateFeedback(score, expectedMatch, structureScore, fillerCount, wordCount),
        metrics: { wordCount, speakingTime, fillerWords: fillerCount, confidence: Math.round(expectedMatch) },
        subScores: { communication: communicationScore, structure: structureScoreRounded, content: contentScore },
        highlights: generateHighlights(communicationScore, structureScoreRounded, contentScore, generateFeedback(score, expectedMatch, structureScore, fillerCount, wordCount).suggestions)
      };
    }

    // No expected answer provided: relevance-first scoring based on keywordMatch
    if (looksLikeGibberish || keywordMatch < 30) {
      const communicationScore = Math.round(Math.max(0, Math.min(100, 100 - fillerCount * 5)));
      const structureScoreRounded = Math.round(Math.max(0, Math.min(100, structureScore)));
      const contentScore = Math.round(Math.max(0, Math.min(100, keywordMatch)));
      return {
        question,
        answer,
        score: 0,
        feedback: generateFeedback(0, keywordMatch, structureScore, fillerCount, wordCount),
        metrics: { wordCount, speakingTime, fillerWords: fillerCount, confidence: Math.round(keywordMatch) },
        subScores: { communication: communicationScore, structure: structureScoreRounded, content: contentScore },
        highlights: generateHighlights(communicationScore, structureScoreRounded, contentScore, generateFeedback(0, keywordMatch, structureScore, fillerCount, wordCount).suggestions)
      };
    }

    // Relevance-weighted final score when no expected answer
    const communicationScore = Math.round(Math.max(0, Math.min(100, 100 - fillerCount * 5)));
    const contentScore = Math.round(Math.max(0, Math.min(100, keywordMatch)));
    const structureScoreRounded = Math.round(Math.max(0, Math.min(100, structureScore)));

    const score = Math.min(100, Math.max(0,
      keywordMatch * 0.7 +
      structureScore * 0.2 +
      communicationScore * 0.1
    ));

    return {
      question,
      answer,
      score: Math.round(score),
      feedback: generateFeedback(score, keywordMatch, structureScore, fillerCount, wordCount),
      metrics: { wordCount, speakingTime, fillerWords: fillerCount, confidence: Math.round(keywordMatch) },
      subScores: { communication: communicationScore, structure: structureScoreRounded, content: contentScore },
      highlights: generateHighlights(communicationScore, structureScoreRounded, contentScore, generateFeedback(score, keywordMatch, structureScore, fillerCount, wordCount).suggestions)
    };
  };

  const extractKeywords = (text: string): string[] => {
    const stopWords = new Set(['the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'is', 'are', 'was', 'were', 'be', 'been', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should', 'may', 'might', 'can', 'this', 'that', 'these', 'those', 'i', 'you', 'he', 'she', 'it', 'we', 'they', 'me', 'him', 'her', 'us', 'them']);
    
    return text.toLowerCase()
      .replace(/[^\w\s]/g, '')
      .split(/\s+/)
      .filter(word => word.length > 2 && !stopWords.has(word));
  };

  const calculateKeywordMatch = (questionKeywords: string[], answerKeywords: string[]): number => {
    if (questionKeywords.length === 0) return 100;
    
    const matches = questionKeywords.filter(q => 
      answerKeywords.some(a => a.includes(q) || q.includes(a))
    );
    
    return Math.round((matches.length / questionKeywords.length) * 100);
  };

  const analyzeStructure = (answer: string): number => {
    const starIndicators = {
      situation: ['when', 'situation', 'time', 'worked', 'job', 'project'],
      task: ['task', 'goal', 'objective', 'responsibility', 'needed'],
      action: ['did', 'implemented', 'created', 'developed', 'worked', 'collaborated'],
      result: ['result', 'outcome', 'achieved', 'improved', 'successful', 'impact']
    };

    let structureScore = 0;
    const answerLower = answer.toLowerCase();

    Object.values(starIndicators).forEach(indicators => {
      if (indicators.some(indicator => answerLower.includes(indicator))) {
        structureScore += 25;
      }
    });

    return structureScore;
  };

  const generateFeedback = (
    score: number, 
    keywordMatch: number, 
    structureScore: number, 
    fillerCount: number, 
    wordCount: number
  ) => {
    const feedback = {
      communication: '',
      structure: '',
      content: '',
      suggestions: [] as string[]
    };

    // Communication feedback
    if (fillerCount === 0) {
      feedback.communication = "Excellent communication with no filler words. Clear and confident delivery.";
    } else if (fillerCount <= 2) {
      feedback.communication = "Good communication with minimal filler words. Consider pausing instead of using fillers.";
    } else {
      feedback.communication = "Communication could be improved by reducing filler words. Practice pausing and thinking before speaking.";
    }

    // Structure feedback
    if (structureScore >= 75) {
      feedback.structure = "Great use of the STAR method! Your answer is well-structured and easy to follow.";
    } else if (structureScore >= 50) {
      feedback.structure = "Good structure, but consider using the STAR method more explicitly for better organization.";
    } else {
      feedback.structure = "Consider using the STAR method (Situation, Task, Action, Result) to structure your response better.";
    }

    // Content feedback
    if (keywordMatch >= 80) {
      feedback.content = "Excellent content relevance! Your answer directly addresses the question.";
    } else if (keywordMatch >= 60) {
      feedback.content = "Good content, but try to be more specific and directly address the key points of the question.";
    } else {
      feedback.content = "Your answer could be more focused on the specific question. Consider rephrasing to better match the question.";
    }

    // Suggestions
    if (wordCount < 30) {
      feedback.suggestions.push("Provide more specific examples and details to strengthen your answer.");
    }
    if (fillerCount > 3) {
      feedback.suggestions.push("Practice speaking without filler words to sound more professional.");
    }
    if (structureScore < 50) {
      feedback.suggestions.push("Use the STAR method: describe the Situation, explain your Task, detail your Actions, and share the Results.");
    }
    if (keywordMatch < 70) {
      feedback.suggestions.push("Focus on directly answering the question with relevant examples.");
    }

    return feedback;
  };

  const generateHighlights = (
    communicationScore: number,
    structureScore: number,
    contentScore: number,
    suggestions: string[]
  ) => {
    const strengths: string[] = [];
    const weaknesses: string[] = [];
    const tips: string[] = [];

    if (communicationScore >= 75) strengths.push('Clear communication');
    if (structureScore >= 75) strengths.push('Well-structured answers');
    if (contentScore >= 75) strengths.push('Strong content relevance');

    if (communicationScore < 60) weaknesses.push('Reduce filler words and improve clarity');
    if (structureScore < 60) weaknesses.push('Use a clearer structure (try STAR)');
    if (contentScore < 60) weaknesses.push('Be more specific and relevant to the question');

    // Tips derived from suggestions
    suggestions.forEach(s => {
      if (!tips.includes(s)) tips.push(s);
    });

    // Add a small actionable tip if none provided
    if (tips.length === 0) tips.push('Practice concise, structured answers using examples.');

    return { strengths, weaknesses, tips };
  };

  if (isAnalyzing) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Brain className="h-5 w-5 animate-pulse" />
            Analyzing Your Answer...
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="text-center space-y-2">
            <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto"></div>
            <p className="text-sm text-muted-foreground">Processing your response with AI analysis...</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!analysis) {
    return null;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Brain className="h-5 w-5" />
          Answer Analysis
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Demo video button */}
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setShowDemo(v => !v)}
            className="px-3 py-1.5 bg-primary text-white rounded-md text-sm hover:opacity-90"
          >
            {showDemo ? 'Hide Demo' : 'View Demo'}
          </button>
        </div>

        {/* Demo video player (toggle) */}
        {showDemo && (
          <div className="w-full bg-black/5 p-2 rounded-md">
            <video
              ref={videoRef}
              controls
              className="w-full rounded-md"
              src="/videos/demo.mp4"
            >
              Your browser does not support the video tag.
            </video>
          </div>
        )}
        {/* Overall Score */}
        <div className="text-center space-y-2">
          <div className="text-3xl font-bold text-primary">{analysis.score}/100</div>
          <div className="text-sm text-muted-foreground">Overall Score</div>
          <Progress value={analysis.score} className="w-full" />
        </div>

        {/* Metrics */}
        <div className="grid grid-cols-2 gap-4">
          <div className="text-center p-3 bg-muted rounded-lg">
            <div className="text-lg font-semibold">{analysis.metrics.wordCount}</div>
            <div className="text-xs text-muted-foreground">Words</div>
          </div>
          <div className="text-center p-3 bg-muted rounded-lg">
            <div className="text-lg font-semibold">{analysis.metrics.speakingTime}s</div>
            <div className="text-xs text-muted-foreground">Speaking Time</div>
          </div>
          <div className="text-center p-3 bg-muted rounded-lg">
            <div className="text-lg font-semibold">{analysis.metrics.fillerWords}</div>
            <div className="text-xs text-muted-foreground">Filler Words</div>
          </div>
          <div className="text-center p-3 bg-muted rounded-lg">
            <div className="text-lg font-semibold">{analysis.metrics.confidence}%</div>
            <div className="text-xs text-muted-foreground">Relevance</div>
          </div>
        </div>

        {/* Feedback Sections */}
        <div className="space-y-3">
          <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
            <div className="flex items-center gap-2 mb-2">
              <CheckCircle className="h-4 w-4 text-green-600" />
              <span className="font-medium text-green-800">Communication</span>
            </div>
            <p className="text-sm text-green-700">{analysis.feedback.communication}</p>
          </div>

          <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
            <div className="flex items-center gap-2 mb-2">
              <Target className="h-4 w-4 text-blue-600" />
              <span className="font-medium text-blue-800">Structure</span>
            </div>
            <p className="text-sm text-blue-700">{analysis.feedback.structure}</p>
          </div>

          <div className="p-3 bg-purple-50 border border-purple-200 rounded-lg">
            <div className="flex items-center gap-2 mb-2">
              <MessageSquare className="h-4 w-4 text-purple-600" />
              <span className="font-medium text-purple-800">Content</span>
            </div>
            <p className="text-sm text-purple-700">{analysis.feedback.content}</p>
          </div>
        </div>

        {/* Suggestions */}
        {analysis.feedback.suggestions.length > 0 && (
          <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
            <div className="flex items-center gap-2 mb-2">
              <Lightbulb className="h-4 w-4 text-yellow-600" />
              <span className="font-medium text-yellow-800">Suggestions for Improvement</span>
            </div>
            <ul className="text-sm text-yellow-700 space-y-1">
              {analysis.feedback.suggestions.map((suggestion, index) => (
                <li key={index} className="flex items-start gap-2">
                  <span className="text-yellow-600">•</span>
                  {suggestion}
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default AnswerAnalyzer;
