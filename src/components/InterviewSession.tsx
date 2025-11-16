import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { 
  Mic, MicOff, Video, VideoOff, Phone, Clock, Brain, 
  MessageSquare, RotateCcw, CheckCircle, AlertCircle, 
  Volume2, VolumeX, Play, Pause
} from 'lucide-react';
import SpeechRecorder from './SpeechRecorder';
import AnswerAnalyzer from './AnswerAnalyzer';
import { fetchAiQuestions, getOrCreateAnonymousId } from '@/lib/ai';
import interviewerAvatar from '@/assets/interviewer-avatar.svg';

interface InterviewSessionProps {
  config: any;
  onEndInterview: (results: InterviewResults) => void;
}

interface InterviewResults {
  score: number;
  feedback: Array<{
    question: string;
    answer: string;
    score: number;
    feedback: string;
    analysis?: {
      communication: string;
      structure: string;
      content: string;
      suggestions: string[];
      metrics: {
        wordCount: number;
        speakingTime: number;
        fillerWords: number;
        confidence: number;
      };
    };
  }>;
  duration: number;
  strengths: string[];
  improvements: string[];
}

const InterviewSession = ({ config, onEndInterview }: InterviewSessionProps) => {
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOn, setIsVideoOn] = useState(true);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const localVideoRef = React.useRef<HTMLVideoElement | null>(null);
  const [timeElapsed, setTimeElapsed] = useState(0);
  const [currentAnswer, setCurrentAnswer] = useState('');
  const [isAnswering, setIsAnswering] = useState(false);
  const [answers, setAnswers] = useState<Array<{
    question: string;
    answer: string;
    analysis?: any;
  }>>([]);
  const [showAnalysis, setShowAnalysis] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speechEnabled, setSpeechEnabled] = useState(true);

  // If AI-provided questions exist, use them; otherwise fallback to defaults
  const fallbackQuestions = [
    {
      id: 1,
      type: 'opening',
      question: "Hello! I'm your AI interviewer. Can you start by telling me about yourself and what brings you here today?",
      expectedDuration: 180
    },
    {
      id: 2,
      type: 'behavioral',
      question: "Tell me about a time when you had to overcome a significant challenge at work. How did you approach it?",
      expectedDuration: 240
    },
    {
      id: 3,
      type: 'technical',
      question: "How would you explain your technical skills and experience relevant to this role?",
      expectedDuration: 300
    },
    {
      id: 4,
      type: 'situational',
      question: "Imagine you're working on a project with a tight deadline, but you discover a major issue. What would you do?",
      expectedDuration: 180
    },
    {
      id: 5,
      type: 'closing',
      question: "Do you have any questions about the role or our company? And is there anything else you'd like to share?",
      expectedDuration: 120
    },
    {
      id: 6,
      type: 'leadership',
      question: "Describe a time when you led a team to achieve a goal — what was your approach and the outcome?",
      expectedDuration: 240
    },
    {
      id: 7,
      type: 'project',
      question: "Tell me about a project you're most proud of. What was your role and what impact did it have?",
      expectedDuration: 240
    },
    {
      id: 8,
      type: 'time-management',
      question: "How do you prioritize tasks when you have multiple deadlines? Give a concrete example.",
      expectedDuration: 180
    },
    {
      id: 9,
      type: 'technical',
      question: "Describe a difficult technical problem you solved. How did you diagnose and fix it?",
      expectedDuration: 300
    },
    {
      id: 10,
      type: 'behavioral',
      question: "Tell me about a time you failed or made a mistake. What did you learn from it?",
      expectedDuration: 180
    },
    {
      id: 11,
      type: 'growth',
      question: "How do you keep your skills up-to-date? Share resources or routines you follow.",
      expectedDuration: 120
    },
    {
      id: 12,
      type: 'communication',
      question: "Explain a complex idea or technical concept to someone without a technical background.",
      expectedDuration: 180
    },
    {
      id: 13,
      type: 'teamwork',
      question: "Describe a conflict you had with a coworker and how you resolved it.",
      expectedDuration: 180
    },
    {
      id: 14,
      type: 'mentoring',
      question: "Have you ever mentored or coached someone? Describe the experience and the results.",
      expectedDuration: 180
    },
    {
      id: 15,
      type: 'planning',
      question: "How do you estimate timelines for projects? Walk me through your process.",
      expectedDuration: 180
    },
    {
      id: 16,
      type: 'decision-making',
      question: "Walk me through a tough decision you made at work and how you arrived at it.",
      expectedDuration: 180
    },
    {
      id: 17,
      type: 'strengths',
      question: "What are your top strengths and how have they helped you perform well in past roles?",
      expectedDuration: 120
    },
    {
      id: 18,
      type: 'weakness',
      question: "What is an area you are actively working to improve and what steps are you taking?",
      expectedDuration: 120
    },
    {
      id: 19,
      type: 'process-improvement',
      question: "Describe a time you identified and implemented an improvement that increased efficiency or quality.",
      expectedDuration: 180
    },
    {
      id: 20,
      type: 'closing',
      question: "Why should we hire you? What unique value would you bring to this role/team?",
      expectedDuration: 180
    }
  ];

  // Small client-side generator to produce AI-like paraphrases from templates
  const produceClientVariants = (base: string[], role?: string, level?: string, needed: number = 10) => {
    const variants: string[] = [];
    const roleHint = role ? ` for a ${role}` : '';
    const levelHint = level === 'entry' ? ' (junior perspective)' : level === 'mid' ? ' (mid-level perspective)' : level === 'senior' ? ' (senior perspective)' : '';
    const prefixes = ['Can you', 'Please', 'Tell me', 'Walk me through', 'How would you'];
    const suffixes = ['', ' — give a concrete example.', ' — what was the outcome?', ' and why?'];

    let i = 0;
    const seen = new Set<string>();
    while (variants.length < needed && i < base.length * prefixes.length * suffixes.length) {
      const b = base[i % base.length];
      const p = prefixes[i % prefixes.length];
      const s = suffixes[Math.floor(i / prefixes.length) % suffixes.length];
      const candidate = `${p} ${b}${roleHint}${levelHint}${s}`.replace(/\s+/g, ' ').trim();
      const presentable = candidate.charAt(0).toUpperCase() + candidate.slice(1);
      const key = presentable.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (!seen.has(key)) {
        variants.push(presentable);
        seen.add(key);
      }
      i++;
    }

    // If still short, append shorter forms
    const fallbackPhrases = ['Describe', 'Explain', 'Share an example of', 'How did you'];
    let j = 0;
    while (variants.length < needed && j < base.length * fallbackPhrases.length) {
      const b = base[j % base.length];
      const f = fallbackPhrases[j % fallbackPhrases.length];
      const candidate = `${f} ${b}${roleHint}${levelHint}`.replace(/\s+/g, ' ').trim();
      const presentable = candidate.charAt(0).toUpperCase() + candidate.slice(1);
      const key = presentable.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (!seen.has(key)) {
        variants.push(presentable);
        seen.add(key);
      }
      j++;
    }

    return variants.slice(0, needed);
  };

  // Respect a requested question count (5..20).
  const requestedCount = Math.max(5, Math.min(20, config?.questionCount || 15));

  // Questions must be AI-provided to guarantee role/level specificity and dedupe.
  const [questions, setQuestions] = React.useState<Array<{ id: number; type: string; question: string; expectedDuration: number }>>([]);
  const [isFetchingAiQuestions, setIsFetchingAiQuestions] = React.useState(true);
  const [aiError, setAiError] = React.useState<string | null>(null);

  // Always try to fetch backend AI questions and replace/update local questions
  React.useEffect(() => {
    let mounted = true;
    const fetchQuestions = async () => {
      try {
        setIsFetchingAiQuestions(true);
        setAiError(null);
        const count = requestedCount;
        
        console.log('Fetching questions with config:', {
          type: config?.type || 'behavioral',
          role: config?.role || '',
          level: config?.experience || 'entry',
          count,
          duration: config?.duration || '30'
        });
        
        // If we can't fetch questions in 5 seconds, use fallback questions
        const timeoutPromise = new Promise((_, reject) => {
          setTimeout(() => reject(new Error('Question fetch timeout')), 5000);
        });

        // declare ai in outer scope so it remains available after try/catch
        let ai: any = [];
        try {
          ai = await Promise.race([
            fetchAiQuestions({ 
              type: config?.type || 'behavioral', 
              role: config?.role || '', 
              level: config?.experience || 'entry', 
              count, 
              duration: config?.duration || '30' 
            }),
            timeoutPromise
          ]);

          console.log('AI returned questions:', ai);
          if (!mounted) return;
        } catch (error) {
          console.warn('AI question fetch timed out, using fallback questions');
          // Use fallback questions immediately
          const mapped = fallbackQuestions.slice(0, count).map((q, idx) => ({ 
            id: idx + 1, 
            type: config?.type || 'general', 
            question: q.question, 
            expectedDuration: q.expectedDuration 
          }));
          setQuestions(mapped);
          setIsFetchingAiQuestions(false);
          setAiError('AI question fetch timed out, using fallback questions');
          return;
        }

        // ensure uniqueness and trim/normalize
        const normalized = Array.isArray(ai) ? ai.map((s: string) => s.trim()).filter(Boolean) : [];
        const unique = Array.from(new Set(normalized));

        // Track seen questions per anonymous client to avoid repeats
        try {
          const anonId = getOrCreateAnonymousId();
          const seenKey = `intervyou_seen_${anonId}`;
          const seenRaw = localStorage.getItem(seenKey);
          let seen: string[] = [];
          try { seen = seenRaw ? JSON.parse(seenRaw) : []; } catch { seen = []; }

          // prefer unseen questions first
          const unseen = unique.filter(q => !seen.includes(q));
          const selected: string[] = [];

          for (let i = 0; i < unseen.length && selected.length < count; i++) selected.push(unseen[i]);
          for (let i = 0; i < unique.length && selected.length < count; i++) if (!selected.includes(unique[i])) selected.push(unique[i]);

          // pad with fallback questions if still short
          let fqIdx = 0;
          while (selected.length < count && fqIdx < fallbackQuestions.length) {
            const candidate = fallbackQuestions[fqIdx++].question;
            if (!selected.includes(candidate)) selected.push(candidate);
          }

          if (selected.length === 0) {
            // AI returned nothing; produce client-side AI-like variants from fallback templates
            const base = fallbackQuestions.map(fq => fq.question);
            const variants = produceClientVariants(base, config?.role, config?.experience, count);
            const mapped = variants.map((q: string, idx: number) => ({ id: idx + 1, type: config?.type || 'general', question: q, expectedDuration: Number(180) }));
            setQuestions(mapped);
            setAiError('AI did not return questions from server; using locally generated AI-style variants.');
          } else {
            const mapped = selected.slice(0, count).map((q: string, idx: number) => ({ id: idx + 1, type: config?.type || 'general', question: q, expectedDuration: Number(180) }));
            setQuestions(mapped);

            // persist newly seen questions
            const newSeen = Array.from(new Set([...seen, ...selected]));
            if (newSeen.length > 200) newSeen.splice(0, newSeen.length - 200);
            try { localStorage.setItem(seenKey, JSON.stringify(newSeen)); } catch { /* ignore */ }
          }
        } catch (e) {
          // if localStorage or anon id fails, fallback to previous behavior
          const padded = unique.slice(0, count);
          let fqIdx = 0;
          while (padded.length < count && fqIdx < fallbackQuestions.length) {
            const candidate = fallbackQuestions[fqIdx++].question;
            if (!padded.includes(candidate)) padded.push(candidate);
          }
          const mapped = padded.slice(0, count).map((q: string, idx: number) => ({ id: idx + 1, type: config?.type || 'general', question: q, expectedDuration: Number(180) }));
          setQuestions(mapped);
        }
      } catch (e: any) {
        console.warn('AI question fetch failed (interview):', e);
        setAiError(e?.message || 'Failed to fetch AI questions');
      } finally {
        if (mounted) setIsFetchingAiQuestions(false);
      }
    };

    fetchQuestions();
    return () => { mounted = false; };
  }, [config?.type, config?.role, config?.experience, requestedCount]);

  // We removed the aggressive client-side generator to ensure questions come from
  // the server-side AI generator (which performs role/level specificity and dedupe).

  const totalQuestions = Math.max(questions.length, 1);
  const progress = ((currentQuestion + 1) / totalQuestions) * 100;

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeElapsed(prev => prev + 1);
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  // Manage camera stream when isVideoOn toggles
  useEffect(() => {
    let mounted = true;
    const startCamera = async () => {
      try {
        if (!isVideoOn) return;
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        if (!mounted) {
          stream.getTracks().forEach(t => t.stop());
          return;
        }
        setLocalStream(stream);
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }
      } catch (e: any) {
        console.warn('Camera access denied or failed:', e?.message || e);
        setIsVideoOn(false);
      }
    };

    const stopCamera = () => {
      if (localStream) {
        localStream.getTracks().forEach(t => t.stop());
        setLocalStream(null);
      }
      if (localVideoRef.current) localVideoRef.current.srcObject = null;
    };

    if (isVideoOn) startCamera(); else stopCamera();

    return () => {
      mounted = false;
      if (localStream) {
        localStream.getTracks().forEach(t => t.stop());
      }
    };
  }, [isVideoOn]);

  // Ensure answers array matches questions length (initialize placeholders)
  useEffect(() => {
    setAnswers(prev => {
      if (prev.length === questions.length) return prev;
      const placeholders = questions.map(q => ({ question: q.question, answer: '' }));
      // copy over any existing known answers into placeholders
      for (let i = 0; i < prev.length; i++) {
        if (prev[i]) placeholders[i] = prev[i];
      }
      return placeholders;
    });
  }, [questions]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Enhanced speech synthesis functionality
  const speakQuestion = (question: string) => {
    if (!speechEnabled || isSpeaking) return;
    
    // Cancel any ongoing speech
    if (window.speechSynthesis.speaking) {
      window.speechSynthesis.cancel();
    }

    // Add natural pauses and emphasis to make it sound more conversational
    const enhancedQuestion = question
      .replace(/\./g, '. ') // Add pause after periods
      .replace(/\?/g, '? ') // Add pause after questions
      .replace(/:/g, ': ') // Add pause after colons
      .replace(/\s+/g, ' ') // Clean up extra spaces
      .trim();

    const utterance = new SpeechSynthesisUtterance(enhancedQuestion);
    utterance.rate = 0.8; // Slower for professional clarity
    utterance.pitch = 1.15; // Higher pitch for female voice
    utterance.volume = 0.95; // Clear volume
    
    // Try to find the best female voice
    const voices = window.speechSynthesis.getVoices();
    console.log('Available voices:', voices.map(v => v.name));
    
    const preferredVoice = voices.find(voice => 
      (voice.name.includes('Female') || voice.name.includes('Woman') || voice.name.includes('Zira') || voice.name.includes('Susan') || voice.name.includes('Hazel')) ||
      (voice.name.includes('Google') && voice.name.includes('Female')) ||
      (voice.name.includes('Microsoft') && voice.name.includes('Female')) ||
      (voice.name.includes('Natural') && voice.name.includes('Female'))
    ) || voices.find(voice => 
      voice.name.includes('Google') || 
      voice.name.includes('Microsoft') ||
      voice.name.includes('Natural') ||
      (voice.lang.startsWith('en') && voice.localService === false)
    );
    
    if (preferredVoice) {
      utterance.voice = preferredVoice;
      console.log('Using voice:', preferredVoice.name);
    }

    utterance.onstart = () => {
      setIsSpeaking(true);
      console.log('Started speaking question');
    };
    utterance.onend = () => {
      setIsSpeaking(false);
      console.log('Finished speaking question');
    };
    utterance.onerror = (event) => {
      setIsSpeaking(false);
      console.error('Speech synthesis error:', event);
    };

    // Add a small delay to ensure smooth transition
    setTimeout(() => {
      window.speechSynthesis.speak(utterance);
    }, 100);
  };

  const stopSpeaking = () => {
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
  };

  // Speak question when it changes or when interview starts
  useEffect(() => {
    if (questions.length > 0 && questions[currentQuestion]?.question && speechEnabled) {
      // Small delay to let the UI update
      const timer = setTimeout(() => {
        speakQuestion(questions[currentQuestion].question);
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [currentQuestion, questions, speechEnabled]);

  // Cleanup speech synthesis on unmount
  useEffect(() => {
    return () => {
      if (window.speechSynthesis.speaking) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleAnswerSubmit = (answer: string) => {
    const newAnswer = {
      question: questions[currentQuestion].question,
      answer: answer
    };

    setAnswers(prev => {
      const copy = [...prev];
      copy[currentQuestion] = newAnswer;
      return copy;
    });
    setCurrentAnswer(answer);
    setShowAnalysis(true);
  };

  const handleAnalysisComplete = (analysis: any) => {
    setAnswers(prev => {
      const copy = [...prev];
      // ensure entry exists
      copy[currentQuestion] = { ...(copy[currentQuestion] || { question: questions[currentQuestion].question, answer: '' }), analysis };
      return copy;
    });
  };

  const handleNextQuestion = () => {
    // ensure current question has an entry (even if empty) so skipped questions are recorded
    setAnswers(prev => {
      const copy = [...prev];
      copy[currentQuestion] = copy[currentQuestion] || { question: questions[currentQuestion].question, answer: '' };
      return copy;
    });

    if (currentQuestion < questions.length - 1) {
      setCurrentQuestion(prev => prev + 1);
      setCurrentAnswer('');
      setIsAnswering(false);
      setShowAnalysis(false);
      
      // Speak the next question after a short delay
      setTimeout(() => {
        if (questions[currentQuestion + 1]?.question && speechEnabled) {
          speakQuestion(questions[currentQuestion + 1].question);
        }
      }, 500);
    } else {
      // End interview: ensure analyses exist for all answers, request server scoring where missing
      finalizeInterview();
    }
  };

  // Request scoring for a single answer (server first, fallback to local helper)
  const scoreAnswer = async (questionText: string, answerText: string, expected?: string) => {
    if (!answerText || !answerText.trim()) {
      // empty answer -> zero analysis
      return {
        question: questionText,
        answer: answerText,
        score: 0,
        feedback: { communication: '', structure: '', content: '', suggestions: [] },
        metrics: { wordCount: 0, speakingTime: 0, fillerWords: 0, confidence: 0 }
      };
    }

    try {
      const { apiPost } = await import('@/lib/api');
      const resp = await apiPost<any>('/ai/score-answer', { question: questionText, answer: answerText, expected });
      const { normalizeServerResult } = await import('@/lib/answerAnalysis');
      return normalizeServerResult(resp.data, questionText, answerText);
    } catch (e) {
      // fallback to client analyzer
      const { performNLPAnalysis } = await import('@/lib/answerAnalysis');
      return performNLPAnalysis(questionText, answerText, expected);
    }
  };

  // Finalize interview: ensure all answers have analysis, then compute overall results
  const finalizeInterview = async () => {
    // Capture the current answers/questions snapshot
    const snapshot = [...answers];
    const promises: Promise<any>[] = [];

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      const ans = snapshot[i] || { question: q.question, answer: '' };
      if (ans.analysis && typeof ans.analysis.score === 'number') {
        // already analyzed
        continue;
      }
      // request scoring and store in place
      const p = scoreAnswer(q.question, ans.answer || '', Array.isArray(config?.expectedAnswers) ? config.expectedAnswers[i] : undefined)
        .then((analysis) => {
          snapshot[i] = { question: q.question, answer: ans.answer || '', analysis };
        })
        .catch(() => {
          snapshot[i] = { question: q.question, answer: ans.answer || '', analysis: { score: 0, feedback: { communication: '', structure: '', content: '', suggestions: [] }, metrics: { wordCount: 0, speakingTime: 0, fillerWords: 0, confidence: 0 } } };
        });
      promises.push(p);
    }

    // Wait for all scoring to finish (or fallback)
    await Promise.all(promises);

    // Post-processing: detect identical answers used across multiple questions
    // and penalize repeated copy-paste answers slightly to encourage unique, question-specific responses.
    const normalizeAnswerText = (s: string) => String(s || '').toLowerCase().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ').trim();
    const answerMap: Record<string, number[]> = {};
    for (let i = 0; i < snapshot.length; i++) {
      const a = snapshot[i]?.answer || '';
      const key = normalizeAnswerText(a);
      if (!answerMap[key]) answerMap[key] = [];
      answerMap[key].push(i);
    }

    // Apply duplicate penalty: for any normalized answer appearing more than once,
    // reduce the score for the 2nd+ occurrences by 15-20 points unless the AI analysis explicitly
    // reports very high confidence and perfect relevance for that question.
    for (const key of Object.keys(answerMap)) {
      const indices = answerMap[key];
      if (key === '' || indices.length < 2) continue;
      // Keep the first occurrence as-is; penalize subsequent ones
      for (let j = 1; j < indices.length; j++) {
        const idx = indices[j];
        const entry = snapshot[idx];
        if (!entry) continue;
        const analysis = entry.analysis || {};
        const currentScore = typeof analysis.score === 'number' ? analysis.score : 0;
        const confidence = analysis.metrics?.confidence ?? 0;
        const relevance = currentScore;
        // If the analysis shows the answer is highly relevant/confident for this question,
        // apply a smaller penalty; otherwise apply a full duplicate penalty.
        const penalty = (confidence >= 85 && relevance >= 90) ? 10 : 20;
        const newScore = Math.max(0, currentScore - penalty);
        // update analysis and add a suggestion about duplication
        snapshot[idx].analysis = {
          ...(snapshot[idx].analysis || {}),
          score: newScore,
          feedback: {
            ...(snapshot[idx].analysis?.feedback || { communication: '', structure: '', content: '', suggestions: [] }),
            suggestions: Array.isArray(snapshot[idx].analysis?.feedback?.suggestions) ? Array.from(new Set([...(snapshot[idx].analysis.feedback.suggestions || []), 'This answer is identical to another response. Tailor your answer to each specific question for better marks.'])) : ['This answer is identical to another response. Tailor your answer to each specific question for better marks.']
          }
        };
      }
    }

    // Now compute overall score and produce InterviewResults
    const safeLen = Math.max(snapshot.length, 1);
    const scoreFor = (ans: any) => {
      const text = ans?.answer ?? '';
      if (!text || (typeof text === 'string' && text.trim() === '')) return 0;
      return typeof ans?.analysis?.score === 'number' ? ans.analysis.score : 0;
    };

    const totalScore = snapshot.reduce((sum, ans) => sum + scoreFor(ans), 0) / safeLen;

    const results: InterviewResults = {
      score: Math.round(totalScore),
      feedback: questions.map((q, idx) => {
        const a = snapshot[idx] || { answer: '', analysis: null };
        const computedScore = scoreFor(a);
        return {
          question: q.question,
          answer: a.answer,
          score: computedScore,
          feedback: a.answer && a.answer.trim() !== '' ? (a.analysis ? `${a.analysis.feedback.communication} ${a.analysis.feedback.structure} ${a.analysis.feedback.content}` : 'No detailed analysis available.') : 'No answer provided.',
          analysis: a.analysis
        };
      }),
      duration: timeElapsed,
      strengths: snapshot.filter(ans => scoreFor(ans) >= 80).length > 0 ? ['Strong communication', 'Good structure', 'Relevant content'] : ['Professional demeanor', 'Good engagement'],
      improvements: snapshot.filter(ans => scoreFor(ans) < 70).length > 0 ? ['Improve answer structure', 'Reduce filler words', 'Provide more specific examples'] : ['Complete the full interview', 'Provide more detailed responses']
    };

    // Update answers state with final analyses
    setAnswers(snapshot);
    onEndInterview(results);
  };

  const handleSkipQuestion = () => {
    // mark current question as skipped (empty answer)
    setAnswers(prev => {
      const copy = [...prev];
      copy[currentQuestion] = { question: questions[currentQuestion].question, answer: '' };
      return copy;
    });

    // move forward or finish if last
    if (currentQuestion < questions.length - 1) {
      setCurrentQuestion(prev => prev + 1);
      setCurrentAnswer('');
      setIsAnswering(false);
      setShowAnalysis(false);
    } else {
      // if last question skipped, end interview
      handleNextQuestion();
    }
  };

  const handleEndInterview = () => {
    const scoreFor = (ans: any) => {
      const text = ans?.answer ?? '';
      if (!text || (typeof text === 'string' && text.trim() === '')) return 0; // skipped
      return typeof ans?.analysis?.score === 'number' ? ans.analysis.score : 70;
    };

    const totalScore = answers.reduce((sum, ans) => sum + scoreFor(ans), 0) / Math.max(answers.length, 1);

    const results: InterviewResults = {
      score: Math.round(totalScore),
      feedback: questions.slice(0, currentQuestion + 1).map((q, idx) => {
        const answer = answers[idx] || { answer: '', analysis: null };
        const computedScore = scoreFor(answer);
        return {
          question: q.question,
          answer: answer.answer,
          score: computedScore,
          feedback: answer.answer && answer.answer.trim() !== '' ?
            (answer.analysis ? `${answer.analysis.feedback.communication} ${answer.analysis.feedback.structure} ${answer.analysis.feedback.content}` : "Interview ended early. Consider completing all questions for comprehensive feedback.") :
            "No answer provided.",
          analysis: answer.analysis
        };
      }),
      duration: timeElapsed,
      strengths: answers.filter(ans => scoreFor(ans) >= 80).length > 0 ? 
        ["Strong communication", "Good structure", "Relevant content"] : 
        ["Professional demeanor", "Good engagement"],
      improvements: answers.filter(ans => scoreFor(ans) < 70).length > 0 ?
        ["Improve answer structure", "Reduce filler words", "Provide more specific examples"] :
        ["Complete the full interview", "Provide more detailed responses"]
    };
    onEndInterview(results);
  };

  const handlePrevQuestion = () => {
    if (currentQuestion > 0) {
      const prevIndex = currentQuestion - 1;
      setCurrentQuestion(prevIndex);
      setIsAnswering(false);
      // Restore previously submitted answer if exists
      const prevAnswer = answers[prevIndex]?.answer || '';
      setCurrentAnswer(prevAnswer);
      // Show analysis if it was present for that answer
      setShowAnalysis(Boolean(answers[prevIndex]?.analysis));
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b border-border bg-card">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-destructive rounded-full animate-pulse" />
                <span className="text-sm font-medium">Recording</span>
              </div>
              <Badge variant="outline">{config.type} Interview</Badge>
            </div>
            
            <div className="flex items-center gap-6">
              <div className="flex items-center gap-2 text-sm">
                <Clock className="h-4 w-4" />
                {formatTime(timeElapsed)}
              </div>
              <Progress value={progress} className="w-32" />
              <span className="text-sm text-muted-foreground">
                {currentQuestion + 1} of {totalQuestions}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8">
        <div className="grid lg:grid-cols-3 gap-8">
          {/* Video Area */}
          <div className="lg:col-span-2 space-y-6">
            {/* AI Interviewer */}
            <Card>
              <CardContent className="p-6">
                <div className="aspect-video bg-gradient-to-br from-primary/10 to-primary/5 rounded-lg flex items-center justify-center mb-4">
                  <div className="relative w-full h-full">
                    {/* AI avatar (center) */}
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="text-center">
                        {/* Professional Female Interviewer - Sarah */}
                        <div className="relative w-40 h-40 mb-4 mx-auto">
                          <div className="relative w-40 h-40 rounded-full overflow-hidden border-4 border-white shadow-2xl">
                            {/* Professional interviewer image */}
                            <div className="w-full h-full flex items-center justify-center relative">
                              {/* Professional SVG avatar */}
                              <img 
                                src={interviewerAvatar} 
                                alt="Sarah - Professional Interviewer" 
                                className={`w-full h-full object-cover transition-all duration-300 ${
                                  isSpeaking ? 'animate-subtle-pulse' : ''
                                }`}
                              />
                              
                              {/* Animated mouth overlay for lip sync */}
                              <div className="absolute bottom-[40%] left-1/2 transform -translate-x-1/2">
                                <div className={`w-16 h-3 rounded-full transition-all duration-100 ${
                                  isSpeaking ? 'animate-talking scale-y-[1.2] scale-x-[1.1]' : 'opacity-0'
                                }`}>
                                  <div className={`w-12 h-1.5 bg-pink-300 rounded-full mx-auto transition-all duration-75 ${
                                    isSpeaking ? 'animate-mouth-move scale-y-[0.8] scale-x-[1.1]' : ''
                                  }`}></div>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                        
                        {/* Speaking animation - enhanced */}
                        {isSpeaking && (
                          <>
                            <div className="absolute -inset-4 border-4 border-green-300 rounded-full animate-ping opacity-60"></div>
                            <div className="absolute -inset-2 border-2 border-blue-400 rounded-full animate-pulse opacity-40"></div>
                          </>
                        )}
                        
                        {/* Professional glow with animation */}
                        <div className={`absolute -inset-2 bg-gradient-to-r from-blue-200 via-purple-200 to-pink-200 rounded-full opacity-20 blur-sm ${
                          isSpeaking ? 'animate-glow-pulse' : ''
                        }`}></div>
                        
                        <h3 className="text-lg font-semibold">AI Interviewer</h3>
                        <p className="text-sm text-muted-foreground">Sarah - Senior Interviewer</p>
                        {isFetchingAiQuestions && (
                          <p className="text-xs text-blue-600 mt-1 animate-pulse">Preparing questions...</p>
                        )}
                        {isSpeaking && (
                          <p className="text-xs text-green-600 mt-1 animate-pulse">Speaking...</p>
                        )}
                        {aiError && (
                          <p className="text-xs text-amber-600 mt-1">{aiError}</p>
                        )}
                      </div>
                    </div>

                    {/* Local user camera (bottom-right small preview) */}
                    {isVideoOn && (
                      <div className="absolute right-4 bottom-4 w-36 h-24 bg-black rounded overflow-hidden border border-border">
                        <video
                          ref={(el) => {
                            localVideoRef.current = el;
                            if (el && localStream) el.srcObject = localStream;
                          }}
                          autoPlay
                          playsInline
                          muted
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                  </div>
                </div>
                
                {/* Controls */}
      <div className="flex items-center justify-center gap-4">
         <Button
           variant={isMuted ? "destructive" : "secondary"}
           size="icon"
           onClick={() => setIsMuted(!isMuted)}
         >
           {isMuted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
         </Button>
         <Button
           variant={!isVideoOn ? "destructive" : "secondary"}
           size="icon"
           onClick={() => setIsVideoOn(!isVideoOn)}
         >
           {isVideoOn ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
         </Button>
         <Button
           variant={speechEnabled ? "secondary" : "outline"}
           size="icon"
           onClick={() => setSpeechEnabled(!speechEnabled)}
         >
           {speechEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
         </Button>
         {isSpeaking && (
           <Button
             variant="outline"
             size="icon"
             onClick={stopSpeaking}
           >
             <Pause className="h-4 w-4" />
           </Button>
         )}
         <Button variant="destructive" size="icon" onClick={handleEndInterview}>
           <Phone className="h-4 w-4" />
         </Button>
                </div>
      </CardContent>
    </Card>

            {/* Speech Recorder (moved to Question card) */}

            {/* Answer Analysis */}
            {showAnalysis && currentAnswer && (
              <AnswerAnalyzer
                question={questions[currentQuestion]?.question || ''}
                answer={currentAnswer}
                onAnalysisComplete={handleAnalysisComplete}
                expectedAnswer={Array.isArray(config?.expectedAnswers) ? config.expectedAnswers[currentQuestion] : undefined}
              />
            )}
          </div>

          {/* Question & Info Panel */}
          <div className="space-y-6">
            {/* Current Question */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MessageSquare className="h-5 w-5" />
                  Question {currentQuestion + 1}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-4">
                    <p className="text-foreground leading-relaxed flex-1">
                      {isFetchingAiQuestions ? (
                        <span className="text-muted-foreground italic">Loading questions...</span>
                      ) : questions[currentQuestion]?.question ? (
                        questions[currentQuestion].question
                      ) : (
                        <span className="text-muted-foreground italic">No questions available</span>
                      )}
                    </p>
                    {speechEnabled && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => speakQuestion(questions[currentQuestion]?.question || '')}
                        className="flex-shrink-0"
                      >
                        <Volume2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                  {/* Microphone recorder placed directly under the question as requested */}
                  <div className="mt-4">
                    {!isAnswering ? (
                      <div className="flex flex-col items-start gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setIsAnswering(true)}
                        >
                          Start Answer
                        </Button>
                        {!currentAnswer && (
                          <p className="text-xs text-muted-foreground">Click to open the microphone and start recording your answer.</p>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-sm text-muted-foreground">Answering...</span>
                          <Button variant="ghost" size="sm" onClick={() => setIsAnswering(false)}>Close</Button>
                        </div>
                        <SpeechRecorder
                          question={questions[currentQuestion]?.question || ''}
                          onAnswerSubmit={(ans) => {
                            handleAnswerSubmit(ans);
                            setIsAnswering(false); // auto-close after submit
                          }}
                          isRecording={isRecording}
                          onRecordingChange={setIsRecording}
                          compact
                          initialTranscript={answers[currentQuestion]?.answer || ''}
                        />
                      </div>
                    )}
                  </div>
                  
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Clock className="h-4 w-4" />
                    Suggested: {Math.floor(questions[currentQuestion]?.expectedDuration / 60)}m {questions[currentQuestion]?.expectedDuration % 60}s
                  </div>

                  <div className="space-y-2">
                    {currentAnswer ? (
                      <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
                        <div className="flex items-center gap-2 mb-2">
                          <CheckCircle className="h-4 w-4 text-green-600" />
                          <span className="text-sm font-medium text-green-800">Answer Submitted</span>
                        </div>
                        <p className="text-sm text-green-700">Your answer has been recorded and analyzed.</p>
                      </div>
                    ) : (
                      <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
                        <div className="flex items-center gap-2 mb-2">
                          <Mic className="h-4 w-4 text-blue-600" />
                          <span className="text-sm font-medium text-blue-800">Ready to Answer</span>
                        </div>
                        <p className="text-sm text-blue-700">Use the voice recorder below to answer this question.</p>
                      </div>
                    )}
                    
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handlePrevQuestion}
                        disabled={currentQuestion === 0}
                        className="w-28"
                      >
                        Previous
                      </Button>

                      {currentQuestion < questions.length - 1 ? (
                        <Button 
                          variant="default" 
                          size="sm" 
                          className="w-28"
                          onClick={handleNextQuestion}
                        >
                          Next
                        </Button>
                      ) : (
                        <Button 
                          variant="success" 
                          size="sm" 
                          className="w-28 gap-2"
                          onClick={handleNextQuestion}
                        >
                          <CheckCircle className="h-4 w-4" />
                          Complete
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Interview Info */}
            <Card>
              <CardHeader>
                <CardTitle>Interview Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Type:</span>
                  <Badge variant="outline" className="capitalize">{config.type}</Badge>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Role:</span>
                  <span className="font-medium">{config.role}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Duration:</span>
                  <span className="font-medium">{config.duration} min</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Progress:</span>
                  <span className="font-medium">{Math.round(progress)}%</span>
                </div>
              </CardContent>
            </Card>

            {/* Quick Tips */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <AlertCircle className="h-5 w-5" />
                  Quick Tips
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="text-sm space-y-2 text-muted-foreground">
                  <li>• Look directly at the camera</li>
                  <li>• Speak clearly and at a steady pace</li>
                  <li>• Use the STAR method for behavioral questions</li>
                  <li>• Take a moment to think before responding</li>
                  <li>• Ask clarifying questions if needed</li>
                </ul>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
};

export default InterviewSession;