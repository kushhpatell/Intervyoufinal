import React, { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Mic, MicOff, Play, Square, RotateCcw, CheckCircle } from 'lucide-react';

interface SpeechRecorderProps {
  onAnswerSubmit: (answer: string) => void;
  question: string;
  isRecording: boolean;
  onRecordingChange: (recording: boolean) => void;
  initialTranscript?: string;
  compact?: boolean;
}

const SpeechRecorder = ({ onAnswerSubmit, question, isRecording, onRecordingChange, compact = false, initialTranscript = '' }: SpeechRecorderProps) => {
  const [transcript, setTranscript] = useState(initialTranscript || '');
  const [isListening, setIsListening] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordingTimerRef = useRef<NodeJS.Timeout | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  useEffect(() => {
    // Initialize speech recognition
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = true;
      recognitionRef.current.interimResults = true;
      recognitionRef.current.lang = 'en-US';
      // @ts-ignore: not in all TS types
      recognitionRef.current.maxAlternatives = 1;

      // @ts-ignore: not in all TS types
      recognitionRef.current.onstart = () => {
        console.log('Speech recognition started successfully');
      };

      recognitionRef.current.onresult = (event) => {
        console.log('Speech recognition result:', event.results);
        let finalTranscript = '';
        let interimTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const transcript = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalTranscript += transcript + ' ';
          } else {
            interimTranscript = transcript;
          }
        }

        console.log('Final transcript:', finalTranscript);
        console.log('Interim transcript:', interimTranscript);
        
        setTranscript(prev => finalTranscript + interimTranscript);
      };

      recognitionRef.current.onerror = (event) => {
        console.error('Speech recognition error:', event.error);
        // Don't stop listening on errors, just log them
        if (event.error === 'no-speech') {
          // Restart recognition if no speech detected
          setTimeout(() => {
            if (isListening && recognitionRef.current) {
              try {
                recognitionRef.current.start();
              } catch (e) {
                console.log('Recognition already started');
              }
            }
          }, 100);
        }
      };

      recognitionRef.current.onend = () => {
        console.log('Speech recognition ended');
        // Auto-restart recognition if we're still supposed to be listening and not paused
        if (isListening && !isPaused && recognitionRef.current) {
          setTimeout(() => {
            try {
              recognitionRef.current?.start();
            } catch (e) {
              console.log('Recognition already started');
            }
          }, 100);
        }
      };
    } else {
      console.error('Speech recognition not supported in this browser');
    }

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      if (recordingTimerRef.current) {
        clearInterval(recordingTimerRef.current);
      }
    };
  }, []);

  // If parent provides an initial transcript (editing previous answer), populate when not currently recording
  useEffect(() => {
    if (!isListening && initialTranscript) {
      setTranscript(initialTranscript);
    }
  }, [initialTranscript]);

  const startRecording = async () => {
    try {
      console.log('Starting recording...');
      
      // First, get microphone permission
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        } 
      });
      
      console.log('Microphone access granted');
      
      // Initialize media recorder
      mediaRecorderRef.current = new MediaRecorder(stream, {
        mimeType: 'audio/webm;codecs=opus'
      });
      audioChunksRef.current = [];

      mediaRecorderRef.current.ondataavailable = (event) => {
        audioChunksRef.current.push(event.data);
      };

      mediaRecorderRef.current.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        setAudioBlob(audioBlob);
        stream.getTracks().forEach(track => track.stop());
      };

      // Start media recording
      mediaRecorderRef.current.start(1000); // Collect data every second
      onRecordingChange(true);
      setIsListening(true);

      // Setup audio context + analyser for live levels
      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        const audioCtx = new AudioCtx();
        audioContextRef.current = audioCtx;
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.6;
        source.connect(analyser);
        analyserRef.current = analyser;
        startLevelMeter();
      } catch (e) {
        console.warn('AudioContext not available for level meter', e);
      }

      // Start speech recognition with retry logic
      const startRecognition = () => {
        if (recognitionRef.current) {
          try {
            recognitionRef.current.start();
            console.log('Speech recognition started');
          } catch (e) {
            console.log('Recognition already started, retrying...');
            setTimeout(startRecognition, 100);
          }
        } else {
          console.error('Speech recognition not initialized');
        }
      };

      // Wait a bit for media recorder to start, then start speech recognition
      setTimeout(startRecognition, 500);

      // Start recording timer
      setRecordingTime(0);
      recordingTimerRef.current = setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);

    } catch (error) {
      console.error('Error starting recording:', error);
      if (error.name === 'NotAllowedError') {
        alert('Microphone permission denied. Please allow microphone access and try again.');
      } else {
        alert('Unable to access microphone. Please check permissions and try again.');
      }
    }
  };

  const startLevelMeter = () => {
    const canvas = canvasRef.current;
    const analyser = analyserRef.current;
    const audioCtx = audioContextRef.current;
    if (!canvas || !analyser || !audioCtx) return;
    const canvasCtx = canvas.getContext('2d');
    const bufferLength = analyser.fftSize;
    const dataArray = new Uint8Array(bufferLength);

    const draw = () => {
      animationFrameRef.current = requestAnimationFrame(draw);
      analyser.getByteTimeDomainData(dataArray);
      if (!canvasCtx) return;
      const { width, height } = canvas;
      canvasCtx.clearRect(0, 0, width, height);

      // compute RMS from time domain data
      let sum = 0;
      for (let i = 0; i < bufferLength; i++) {
        const v = (dataArray[i] - 128) / 128; // normalize -1..1
        sum += v * v;
      }
      const rms = Math.sqrt(sum / bufferLength);
      const db = 20 * Math.log10(rms || 1e-6);

      // draw background bar
      const padding = 2;
      const barW = width - padding * 2;
      const barH = Math.max(8, height - padding * 2);
      const x = padding;
      const y = (height - barH) / 2;

      // rounded background
      canvasCtx.fillStyle = 'rgba(0,0,0,0.06)';
      roundRect(canvasCtx, x, y, barW, barH, 4);
      canvasCtx.fill();

      // filled level
      const fillW = Math.max(0, Math.min(1, rms)) * barW;
      const grd = canvasCtx.createLinearGradient(x, 0, x + barW, 0);
      grd.addColorStop(0, '#34D399');
      grd.addColorStop(0.6, '#60A5FA');
      grd.addColorStop(1, '#F97373');
      canvasCtx.fillStyle = grd;
      roundRect(canvasCtx, x, y, fillW, barH, 4);
      canvasCtx.fill();

      // dB text
      canvasCtx.font = '11px ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto';
      canvasCtx.fillStyle = 'var(--foreground, #111827)';
      const dbText = db === -120 ? '-∞ dB' : `${Math.round(db)} dB`;
      canvasCtx.textAlign = 'right';
      canvasCtx.textBaseline = 'middle';
      canvasCtx.fillText(dbText, x + barW - 6, y + barH / 2 + 1);
    };

    const roundRect = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    };

    if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    draw();
  };

  const pauseRecording = () => {
    if (recognitionRef.current && isListening) {
      recognitionRef.current.stop();
      setIsPaused(true);
    }
  };

  const resumeRecording = () => {
    if (recognitionRef.current && isListening && isPaused) {
      try {
        recognitionRef.current.start();
        setIsPaused(false);
      } catch (e) {
        console.log('Recognition already started');
      }
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isListening) {
      mediaRecorderRef.current.stop();
      onRecordingChange(false);
      setIsListening(false);
      setIsPaused(false);
    }

    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }

    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
    }

    // stop level meter
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    if (analyserRef.current) {
      try {
        analyserRef.current.disconnect();
      } catch (e) {}
      analyserRef.current = null;
    }
    if (audioContextRef.current) {
      try {
        audioContextRef.current.close();
      } catch (e) {}
      audioContextRef.current = null;
    }
  };

  const playRecording = () => {
    if (audioBlob && !isPlaying) {
      const audioUrl = URL.createObjectURL(audioBlob);
      audioRef.current = new Audio(audioUrl);
      audioRef.current.play();
      setIsPlaying(true);

      audioRef.current.onended = () => {
        setIsPlaying(false);
        URL.revokeObjectURL(audioUrl);
      };
    }
  };

  const stopPlaying = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      setIsPlaying(false);
    }
  };

  const resetRecording = () => {
    setTranscript('');
    setAudioBlob(null);
    setRecordingTime(0);
    onRecordingChange(false);
    setIsListening(false);
    setIsPlaying(false);
    // cleanup audio context & meter
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    if (analyserRef.current) {
      try { analyserRef.current.disconnect(); } catch (e) {}
      analyserRef.current = null;
    }
    if (audioContextRef.current) {
      try { audioContextRef.current.close(); } catch (e) {}
      audioContextRef.current = null;
    }
  };

  const submitAnswer = () => {
    if (transcript.trim()) {
      onAnswerSubmit(transcript.trim());
      resetRecording();
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <Card className={compact ? 'shadow-none border border-muted-foreground/10' : 'max-w-md'}>
      <CardHeader className={compact ? 'py-2 px-3' : 'py-3 px-4'}>
        <CardTitle className={`flex items-center gap-2 ${compact ? 'text-base' : 'text-lg'}`}>
          <Mic className={compact ? 'h-4 w-4' : 'h-5 w-5'} />
          {compact ? 'Voice' : 'Voice Response'}
        </CardTitle>
      </CardHeader>
      <CardContent className={compact ? 'space-y-2 py-2 px-3' : 'space-y-3 py-3 px-4'}>
        {/* Question Display */}
        {!compact && (
          <div className="p-3 bg-muted rounded-lg">
            <p className="text-sm font-medium text-foreground">{question}</p>
          </div>
        )}

        {/* Recording Controls */}
    <div className="flex items-center justify-center gap-2">
          <Button
            variant={isListening ? "destructive" : "default"}
      size={compact ? "sm" : "default"}
      onClick={isListening ? stopRecording : startRecording}
            disabled={!('webkitSpeechRecognition' in window || 'SpeechRecognition' in window)}
      className={`${compact ? 'w-10 h-10' : 'w-12 h-12'} rounded-full ${isListening ? 'animate-pulse' : ''}`}
          >
            {isListening ? <MicOff className={compact ? 'h-4 w-4' : 'h-6 w-6'} /> : <Mic className={compact ? 'h-4 w-4' : 'h-6 w-6'} />}
          </Button>
          {isListening && (
            <Button
              variant={isPaused ? "default" : "outline"}
              size="sm"
              onClick={isPaused ? resumeRecording : pauseRecording}
              className="w-8 h-8 rounded-full"
            >
              {isPaused ? <Mic className="h-3 w-3" /> : <MicOff className="h-3 w-3" />}
            </Button>
          )}
        </div>

        {/* Recording Status */}
        {isListening && (
          <div className="text-center">
            <div className="flex items-center justify-center gap-1">
              <div className={`w-2 h-2 rounded-full ${isPaused ? 'bg-yellow-500' : 'bg-destructive animate-pulse'}`} />
              <span className={`text-xs font-medium ${isPaused ? 'text-yellow-600' : 'text-destructive'}`}>{isPaused ? 'Paused' : 'Recording...'}</span>
            </div>
            <Badge variant="outline" className="text-xs">{formatTime(recordingTime)}</Badge>
            {/* Live levels meter */}
            <div className="mt-2 flex items-center justify-center">
              <canvas ref={canvasRef} width={260} height={36} className="w-full max-w-xs rounded-sm bg-muted" />
            </div>
          </div>
        )}

        {/* Audio Playback Controls */}
        {audioBlob && !isListening && (
          <div className="flex items-center justify-center gap-1">
            <Button
              variant="outline"
              size="sm"
              onClick={isPlaying ? stopPlaying : playRecording}
              className="px-2 py-1"
            >
              {isPlaying ? <Square className="h-3 w-3" /> : <Play className="h-3 w-3" />}
              {isPlaying ? 'Stop' : 'Play'}
            </Button>
          </div>
        )}

        {/* Transcript Display */}
        <div className="space-y-1">
          <label className="text-xs font-medium">Transcript:</label>
          <Textarea
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder="Your answer will appear here as you speak..."
            className={compact ? 'min-h-[40px] text-xs resize-none' : 'min-h-[100px] resize-none'}
          />
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="sm"
            onClick={resetRecording}
            className="flex-1"
          >
            <RotateCcw className="h-3 w-3 mr-1" />
            Reset
          </Button>
          <Button
            variant="default"
            size="sm"
            onClick={submitAnswer}
            disabled={!transcript.trim()}
            className="flex-1"
          >
            <CheckCircle className="h-3 w-3 mr-1" />
            Submit
          </Button>
        </div>

        {/* Browser Support Warning */}
        {!('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) && (
          <div className="p-2 bg-yellow-50 border border-yellow-200 rounded-lg mt-2">
            <p className="text-xs text-yellow-800">
              ⚠️ Speech recognition is not supported in this browser. 
              Please use Chrome, Edge, or Safari for voice input.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default SpeechRecorder;
