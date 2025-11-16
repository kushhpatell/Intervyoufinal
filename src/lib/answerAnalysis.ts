export interface AnswerAnalysis {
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

// Lightweight keyword extractor used by the local fallback analyzer
function extractKeywords(text: string): string[] {
  const stopWords = new Set(['the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'is', 'are', 'was', 'were', 'be', 'been', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should', 'may', 'might', 'can', 'this', 'that', 'these', 'those', 'i', 'you', 'he', 'she', 'it', 'we', 'they', 'me', 'him', 'her', 'us', 'them']);
  return text.toLowerCase()
    .replace(/[^\\w\s]/g, '')
    .split(/\s+/)
    .filter(word => word.length > 2 && !stopWords.has(word));
}

function calculateKeywordMatch(questionKeywords: string[], answerKeywords: string[]): number {
  if (questionKeywords.length === 0) return 100;
  const matches = questionKeywords.filter(q => answerKeywords.some(a => a.includes(q) || q.includes(a)));
  return Math.round((matches.length / questionKeywords.length) * 100);
}

function analyzeStructure(answer: string): number {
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
}

function generateFeedback(
  score: number,
  keywordMatch: number,
  structureScore: number,
  fillerCount: number,
  wordCount: number
) {
  const feedback = {
    communication: '',
    structure: '',
    content: '',
    suggestions: [] as string[]
  };
  if (fillerCount === 0) {
    feedback.communication = 'Excellent communication with no filler words. Clear and confident delivery.';
  } else if (fillerCount <= 2) {
    feedback.communication = 'Good communication with minimal filler words. Consider pausing instead of using fillers.';
  } else {
    feedback.communication = 'Communication could be improved by reducing filler words. Practice pausing and thinking before speaking.';
  }
  if (structureScore >= 75) {
    feedback.structure = 'Great use of the STAR method! Your answer is well-structured and easy to follow.';
  } else if (structureScore >= 50) {
    feedback.structure = 'Good structure, but consider using the STAR method more explicitly for better organization.';
  } else {
    feedback.structure = 'Consider using the STAR method (Situation, Task, Action, Result) to structure your response better.';
  }
  if (keywordMatch >= 80) {
    feedback.content = 'Excellent content relevance! Your answer directly addresses the question.';
  } else if (keywordMatch >= 60) {
    feedback.content = 'Good content, but try to be more specific and directly address the key points of the question.';
  } else {
    feedback.content = 'Your answer could be more focused on the specific question. Consider rephrasing to better match the question.';
  }
  if (wordCount < 30) feedback.suggestions.push('Provide more specific examples and details to strengthen your answer.');
  if (fillerCount > 3) feedback.suggestions.push('Practice speaking without filler words to sound more professional.');
  if (structureScore < 50) feedback.suggestions.push('Use the STAR method: describe the Situation, explain your Task, detail your Actions, and share the Results.');
  if (keywordMatch < 70) feedback.suggestions.push('Focus on directly answering the question with relevant examples.');
  return feedback;
}

function generateHighlights(
  communicationScore: number,
  structureScore: number,
  contentScore: number,
  suggestions: string[]
) {
  const strengths: string[] = [];
  const weaknesses: string[] = [];
  const tips: string[] = [];
  if (communicationScore >= 75) strengths.push('Clear communication');
  if (structureScore >= 75) strengths.push('Well-structured answers');
  if (contentScore >= 75) strengths.push('Strong content relevance');
  if (communicationScore < 60) weaknesses.push('Reduce filler words and improve clarity');
  if (structureScore < 60) weaknesses.push('Use a clearer structure (try STAR)');
  if (contentScore < 60) weaknesses.push('Be more specific and relevant to the question');
  suggestions.forEach(s => { if (!tips.includes(s)) tips.push(s); });
  if (tips.length === 0) tips.push('Practice concise, structured answers using examples.');
  return { strengths, weaknesses, tips };
}

// Normalize a server response into AnswerAnalysis shape
export function normalizeServerResult(serverResult: any, question: string, answer: string): AnswerAnalysis {
  const normalized: AnswerAnalysis = {
    question,
    answer,
    score: Math.round(Number(serverResult.score) || 0),
    feedback: {
      communication: serverResult.feedback?.communication || serverResult.feedback?.comm || '',
      structure: serverResult.feedback?.structure || '',
      content: serverResult.feedback?.content || '',
      suggestions: serverResult.feedback?.suggestions || serverResult.suggestions || []
    },
    metrics: {
      wordCount: serverResult.metrics?.wordCount || answer.split(/\s+/).filter(Boolean).length,
      speakingTime: serverResult.metrics?.speakingTime || Math.round((answer.split(/\s+/).filter(Boolean).length / 150) * 60),
      fillerWords: serverResult.metrics?.fillerWords || 0,
      confidence: Math.round(serverResult.metrics?.confidence || serverResult.confidence || 0)
    },
    subScores: {
      communication: serverResult.subScores?.communication || serverResult.subScores?.comm || 0,
      structure: serverResult.subScores?.structure || 0,
      content: serverResult.subScores?.content || 0
    },
    highlights: {
      strengths: serverResult.highlights?.strengths || [],
      weaknesses: serverResult.highlights?.weaknesses || [],
      tips: serverResult.highlights?.tips || []
    }
  };

  return normalized;
}

// Local fallback analyzer (copied logic from component-level fallback)
export function performNLPAnalysis(question: string, answer: string, expected?: string): AnswerAnalysis {
  const rawWords = answer.split(/\s+/).filter(Boolean);
  const words = rawWords.map(w => w.toLowerCase());
  const wordCount = words.length;
  const speakingTime = Math.round((wordCount / 150) * 60);
  const fillerWordsList = ['um', 'uh', 'like', 'you know', 'basically', 'actually', 'sort of', 'kind of'];
  const fillerCount = words.filter(word => fillerWordsList.includes(word)).length;
  const alphaWords = words.filter(w => /[a-zA-Z]/.test(w));
  const vowelWords = words.filter(w => /[aeiou]/i.test(w));
  const nonAlphaRatio = wordCount > 0 ? (wordCount - alphaWords.length) / wordCount : 0;
  const vowelRatio = wordCount > 0 ? vowelWords.length / wordCount : 0;
  const questionKeywords = extractKeywords(question);
  const answerKeywords = extractKeywords(answer);
  const keywordMatch = calculateKeywordMatch(questionKeywords, answerKeywords);
  let expectedMatch: number | null = null;
  if (expected && expected.trim()) {
    const expectedKeywords = extractKeywords(expected);
    expectedMatch = calculateKeywordMatch(expectedKeywords, answerKeywords);
  }
  const structureScore = analyzeStructure(answer);
  const looksLikeGibberish = (
    wordCount === 0 ||
    wordCount < 3 && (keywordMatch < 30 && (expectedMatch === null || expectedMatch < 30)) ||
    nonAlphaRatio > 0.6 ||
    vowelRatio < 0.35 ||
    (answerKeywords.length === 0 && wordCount < 6)
  );

  if (expectedMatch !== null) {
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
}
