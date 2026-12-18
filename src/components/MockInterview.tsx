import React, { useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import { api } from '../services/api';
import { InterviewQuestion, QuestionAnswerRecord, InterviewSession } from '../types';
import {
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  CheckCircle2,
  AlertCircle,
  Clock,
  Sparkles,
  Award,
  Layers,
  HelpCircle,
  MessageSquare,
  Bot,
  ChevronRight,
  Settings,
  Radio,
  Sliders,
  Gauge,
  Activity
} from 'lucide-react';

interface MockInterviewProps {
  initialQuestions?: InterviewQuestion[];
  onCompleteSession: (session: InterviewSession) => void;
  setActiveTab: (tab: string) => void;
}

export const MockInterview: React.FC<MockInterviewProps> = ({
  initialQuestions,
  onCompleteSession,
  setActiveTab
}) => {
  const questions = initialQuestions || [];

  if (!questions || questions.length === 0) {
    return (
      <div className="p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center max-w-lg mx-auto mt-12 space-y-4 shadow-sm">
        <h3 className="text-lg font-bold text-slate-900 dark:text-white">No Practice Questions Loaded</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">Generate personalized interview questions based on your resume or target company to begin your practice session.</p>
        <button
          onClick={() => setActiveTab('generate')}
          className="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-extrabold text-xs shadow-lg shadow-indigo-600/30 transition-all cursor-pointer inline-flex items-center gap-2"
        >
          <span>Open AI Question Studio</span>
        </button>
      </div>
    );
  }

  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [userAnswer, setUserAnswer] = useState<string>('');
  const [isEvaluating, setIsEvaluating] = useState<boolean>(false);
  const [currentRecord, setCurrentRecord] = useState<QuestionAnswerRecord | null>(null);
  const [followup, setFollowup] = useState<string>('');
  const [evalError, setEvalError] = useState<string>('');
  const [recordsList, setRecordsList] = useState<QuestionAnswerRecord[]>([]);

  // Speech Recognition (STT) state
  const [isListening, setIsListening] = useState<boolean>(false);
  const [interimTranscript, setInterimTranscript] = useState<string>('');
  const [speakingTime, setSpeakingTime] = useState<number>(0);
  const recognitionRef = useRef<any>(null);
  const speakingTimerRef = useRef<any>(null);

  // Speech Synthesis (TTS) state & controls
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState<string>('');
  const [speechRate, setSpeechRate] = useState<number>(0.95);
  const [autoReadQuestion, setAutoReadQuestion] = useState<boolean>(false);
  const [showSettings, setShowSettings] = useState<boolean>(false);

  // Audio Playback states for elements
  const [isPlayingAudio, setIsPlayingAudio] = useState<boolean>(false);
  const [isPlayingFeedbackAudio, setIsPlayingFeedbackAudio] = useState<boolean>(false);
  const [isPlayingIdealAudio, setIsPlayingIdealAudio] = useState<boolean>(false);

  // Timer per question
  const [timerSeconds, setTimerSeconds] = useState<number>(180);

  const currentQ = questions[currentIndex];

  // Load browser speech synthesis voices
  useEffect(() => {
    if ('speechSynthesis' in window) {
      const updateVoices = () => {
        const voices = window.speechSynthesis.getVoices();
        const enVoices = voices.filter((v) => v.lang.startsWith('en'));
        const available = enVoices.length > 0 ? enVoices : voices;
        setAvailableVoices(available);
        if (available.length > 0 && !selectedVoiceURI) {
          const preferred =
            available.find(
              (v) =>
                v.name.includes('Natural') ||
                v.name.includes('Google') ||
                v.name.includes('Samantha') ||
                v.name.includes('Daniel')
            ) || available[0];
          setSelectedVoiceURI(preferred.voiceURI);
        }
      };

      updateVoices();
      window.speechSynthesis.onvoiceschanged = updateVoices;
    }
  }, []);

  // Question switch lifecycle cleanup & Auto-Read trigger
  useEffect(() => {
    setTimerSeconds(180);
    setUserAnswer('');
    setInterimTranscript('');
    setCurrentRecord(null);
    setFollowup('');
    setIsPlayingAudio(false);
    setIsPlayingFeedbackAudio(false);
    setIsPlayingIdealAudio(false);
    setSpeakingTime(0);

    if (speakingTimerRef.current) {
      clearInterval(speakingTimerRef.current);
    }

    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {}
      setIsListening(false);
    }

    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }

    if (autoReadQuestion && currentQ) {
      const timeoutId = setTimeout(() => {
        speakText(currentQ.question, () => setIsPlayingAudio(true), () => setIsPlayingAudio(false));
      }, 400);
      return () => clearTimeout(timeoutId);
    }
  }, [currentIndex]);

  // General unmount cleanup
  useEffect(() => {
    return () => {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch (e) {}
      }
      if (speakingTimerRef.current) {
        clearInterval(speakingTimerRef.current);
      }
    };
  }, []);

  // Countdown timer per question
  useEffect(() => {
    const timer = setInterval(() => {
      setTimerSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [currentIndex]);

  // Helper for TTS playback with custom voice and rate settings
  const speakText = (text: string, onStartCallback?: () => void, onEndCallback?: () => void) => {
    if (!('speechSynthesis' in window)) {
      alert('Text-to-Speech audio reader is not supported in this browser.');
      return;
    }

    window.speechSynthesis.cancel();
    setIsPlayingAudio(false);
    setIsPlayingFeedbackAudio(false);
    setIsPlayingIdealAudio(false);

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = speechRate;
    utterance.pitch = 1.0;

    if (selectedVoiceURI && availableVoices.length > 0) {
      const voiceObj = availableVoices.find((v) => v.voiceURI === selectedVoiceURI);
      if (voiceObj) utterance.voice = voiceObj;
    }

    utterance.onstart = () => onStartCallback && onStartCallback();
    utterance.onend = () => onEndCallback && onEndCallback();
    utterance.onerror = () => onEndCallback && onEndCallback();

    window.speechSynthesis.speak(utterance);
  };

  // Toggle Reading Question Aloud
  const toggleReadQuestion = () => {
    if (isPlayingAudio) {
      window.speechSynthesis.cancel();
      setIsPlayingAudio(false);
    } else {
      speakText(currentQ.question, () => setIsPlayingAudio(true), () => setIsPlayingAudio(false));
    }
  };

  // Toggle Reading AI Feedback Aloud
  const toggleReadFeedback = () => {
    if (!currentRecord) return;
    if (isPlayingFeedbackAudio) {
      window.speechSynthesis.cancel();
      setIsPlayingFeedbackAudio(false);
    } else {
      const textToSpeak = `Feedback: ${currentRecord.detailedFeedback}. Technical correctness: ${currentRecord.technicalCorrectness}.`;
      speakText(textToSpeak, () => setIsPlayingFeedbackAudio(true), () => setIsPlayingFeedbackAudio(false));
    }
  };

  // Toggle Reading Ideal Answer Aloud
  const toggleReadIdealAnswer = () => {
    if (!currentRecord?.idealSampleAnswer) return;
    if (isPlayingIdealAudio) {
      window.speechSynthesis.cancel();
      setIsPlayingIdealAudio(false);
    } else {
      speakText(
        `Gold standard sample answer: ${currentRecord.idealSampleAnswer}`,
        () => setIsPlayingIdealAudio(true),
        () => setIsPlayingIdealAudio(false)
      );
    }
  };

  // Web Speech STT Setup & Dictation Toggle
  const toggleSpeechRecognition = () => {
    if (isListening) {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch (e) {}
      }
      setIsListening(false);
      if (speakingTimerRef.current) {
        clearInterval(speakingTimerRef.current);
      }
      return;
    }

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert('Speech-to-Text dictation is not supported in this browser version. Please type your answer directly.');
      return;
    }

    // Pause any reading TTS if playing
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setIsPlayingAudio(false);
      setIsPlayingFeedbackAudio(false);
      setIsPlayingIdealAudio(false);
    }

    const rec = new SpeechRecognition();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = 'en-US';

    rec.onstart = () => {
      setIsListening(true);
      setSpeakingTime(0);
      speakingTimerRef.current = setInterval(() => {
        setSpeakingTime((prev) => prev + 1);
      }, 1000);
    };

    rec.onresult = (event: any) => {
      let finalStr = '';
      let interimStr = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcriptChunk = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalStr += transcriptChunk;
        } else {
          interimStr += transcriptChunk;
        }
      }

      setInterimTranscript(interimStr);

      if (finalStr) {
        setUserAnswer((prev) => (prev ? prev + ' ' + finalStr : finalStr));
        setInterimTranscript('');
      }
    };

    rec.onerror = (err: any) => {
      console.warn('Speech recognition error:', err);
      setIsListening(false);
      if (speakingTimerRef.current) clearInterval(speakingTimerRef.current);
    };

    rec.onend = () => {
      setIsListening(false);
      setInterimTranscript('');
      if (speakingTimerRef.current) clearInterval(speakingTimerRef.current);
    };

    recognitionRef.current = rec;
    rec.start();
  };

  // Helper to count word metrics and filler words
  const analyzeAnswerMetrics = (text: string) => {
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    const fillerPatterns = [
      /\bum\b/gi,
      /\buh\b/gi,
      /\blike\b/gi,
      /\bbasically\b/gi,
      /\byou know\b/gi,
      /\bactually\b/gi,
      /\bliterally\b/gi,
      /\bkind of\b/gi,
      /\bsort of\b/gi
    ];

    let fillerCount = 0;
    const detectedFillers: string[] = [];

    fillerPatterns.forEach((pattern) => {
      const matches = text.match(pattern);
      if (matches) {
        fillerCount += matches.length;
        detectedFillers.push(...matches.map((m) => m.toLowerCase()));
      }
    });

    const wpm = speakingTime > 0 ? Math.round((words / speakingTime) * 60) : 0;
    const uniqueFillers = Array.from(new Set(detectedFillers));

    return { words, fillerCount, wpm, uniqueFillers };
  };

  const metrics = analyzeAnswerMetrics(userAnswer + ' ' + interimTranscript);

  // Submit Answer for AI Evaluation
  const handleSubmitAnswer = async () => {
    const finalAnswer = (userAnswer + ' ' + interimTranscript).trim();
    if (!finalAnswer) {
      alert('Please type or dictate an answer before submitting.');
      return;
    }

    if (isListening) {
      toggleSpeechRecognition();
    }

    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }

    setIsEvaluating(true);
    setEvalError('');
    try {
      const res = await api.evaluateAnswer({
        questionId: currentQ.id,
        questionText: currentQ.question,
        userAnswer: finalAnswer,
        category: currentQ.category,
        difficulty: currentQ.difficulty,
        expectedTopics: currentQ.expectedTopics
      });

      setCurrentRecord(res.evaluation);
      if (res.followupQuestion) {
        setFollowup(res.followupQuestion);
      }
      setRecordsList((prev) => [...prev, res.evaluation]);
    } catch (err: any) {
      setEvalError(err.message || 'AI answer evaluation failed. Please check your connection or GEMINI_API_KEY configuration.');
    } finally {
      setIsEvaluating(false);
    }
  };

  // Handle Next Question or Complete Session
  const handleNextOrFinish = async () => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex((prev) => prev + 1);
      setEvalError('');
    } else {
      confetti({ particleCount: 140, spread: 80, origin: { y: 0.6 } });

      try {
        if (!currentQ.sessionId) {
          throw new Error('Missing interview session ID. Please generate questions from the Question Studio.');
        }
        const saved = await api.saveSession({
          sessionId: currentQ.sessionId,
          sessionTitle: `${currentQ.category || 'Technical'} Interview Session`,
        });
        onCompleteSession(saved.session);
      } catch (err: any) {
        setEvalError(err.message || 'Failed to generate final report.');
      }
    }
  };

  const minutes = Math.floor(timerSeconds / 60);
  const seconds = timerSeconds % 60;

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* TOP BAR: STEP COUNT, TIMER & VOICE SETTINGS BUTTON */}
      <div className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-indigo-600 to-purple-600 text-white font-black text-sm flex items-center justify-center shadow-md shadow-indigo-600/20 font-heading">
            {currentIndex + 1}/{questions.length}
          </span>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white font-heading">
              AI Mock Interview Studio
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Category: <strong className="text-indigo-600 dark:text-indigo-400">{currentQ.category}</strong> • Difficulty:{' '}
              <strong className="text-amber-500">{currentQ.difficulty}</strong>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Settings Modal Toggle */}
          <button
            onClick={() => setShowSettings(!showSettings)}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-2xl text-xs font-bold border transition-all cursor-pointer ${
              showSettings
                ? 'bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-600/20'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-500'
            }`}
          >
            <Settings className="w-4 h-4" />
            <span>Voice Controls</span>
          </button>

          {/* Countdown Timer Pill */}
          <div className="flex items-center gap-2.5 px-4 py-2 rounded-2xl bg-slate-100 dark:bg-slate-800/80 text-slate-800 dark:text-slate-200 text-xs font-mono font-bold border border-slate-200 dark:border-slate-700">
            <Clock className="w-4 h-4 text-amber-500 animate-pulse" />
            <span>
              {minutes}:{seconds < 10 ? `0${seconds}` : seconds} remaining
            </span>
          </div>
        </div>
      </div>

      {/* VOICE SETTINGS PANEL (EXPANDABLE) */}
      {showSettings && (
        <div className="p-6 rounded-3xl bg-slate-900 text-white border border-indigo-500/30 shadow-xl space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <h4 className="text-xs font-extrabold text-indigo-400 uppercase tracking-wider flex items-center gap-2">
              <Sliders className="w-4 h-4 text-indigo-400" />
              Voice & Audio Settings
            </h4>
            <span className="text-[11px] text-slate-400">Audio Customization</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* Voice Dropdown */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-300">AI Interviewer Voice</label>
              <select
                value={selectedVoiceURI}
                onChange={(e) => setSelectedVoiceURI(e.target.value)}
                className="w-full text-xs p-2.5 rounded-xl bg-slate-800 text-slate-100 border border-slate-700 focus:outline-none focus:border-indigo-500"
              >
                {availableVoices.map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {v.name} ({v.lang})
                  </option>
                ))}
                {availableVoices.length === 0 && <option value="">Default System Voice</option>}
              </select>
            </div>

            {/* Speech Rate Slider */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-bold text-slate-300">
                <span>Reading Speed</span>
                <span className="text-indigo-400">{speechRate}x</span>
              </div>
              <input
                type="range"
                min="0.75"
                max="1.25"
                step="0.05"
                value={speechRate}
                onChange={(e) => setSpeechRate(parseFloat(e.target.value))}
                className="w-full accent-indigo-500 cursor-pointer"
              />
            </div>

            {/* Auto Read Toggle */}
            <div className="space-y-1.5 flex flex-col justify-end">
              <label className="flex items-center gap-2.5 text-xs font-bold text-slate-300 cursor-pointer pt-2">
                <input
                  type="checkbox"
                  checked={autoReadQuestion}
                  onChange={(e) => setAutoReadQuestion(e.target.checked)}
                  className="w-4 h-4 rounded text-indigo-600 accent-indigo-500 cursor-pointer"
                />
                <span>Auto-read question when loading</span>
              </label>
            </div>
          </div>
        </div>
      )}

      {/* QUESTION CARD WITH AI INTERVIEWER AVATAR */}
      <div className="relative overflow-hidden p-6 sm:p-8 rounded-3xl theme-hero text-white shadow-lg space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/20">
          {/* AI Avatar */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/15 border border-white/25 text-white flex items-center justify-center shadow-inner">
              <Bot className={`w-5 h-5 ${isPlayingAudio ? 'animate-bounce' : 'animate-pulse'}`} />
            </div>
            <div>
              <span className="text-xs font-extrabold text-white uppercase tracking-wider block">
                AI Interview Coach
              </span>
              <span className="text-xs text-white/80">Friendly Practice Evaluator</span>
            </div>
          </div>

          {/* Audio TTS Reader Button */}
          <button
            onClick={toggleReadQuestion}
            className={`flex items-center gap-2 px-4 py-2 rounded-2xl text-xs font-bold border transition-all cursor-pointer ${
              isPlayingAudio
                ? 'bg-rose-500/30 text-white border-rose-300/60 animate-pulse'
                : 'bg-white/15 hover:bg-white/25 text-white border-white/25'
            }`}
          >
            {isPlayingAudio ? (
              <>
                <VolumeX className="w-4 h-4" />
                <span>Stop Reading</span>
              </>
            ) : (
              <>
                <Volume2 className="w-4 h-4" />
                <span>Read Question Aloud</span>
              </>
            )}
          </button>
        </div>

        {/* Question Text */}
        <h2 className="text-lg sm:text-2xl font-bold leading-relaxed text-white font-heading">
          "{currentQ.question}"
        </h2>

        {/* Cited Sources */}
        {currentQ.ragContextSources && currentQ.ragContextSources.length > 0 && (
          <div className="p-3.5 rounded-2xl bg-white/15 border border-white/20 flex items-center gap-2.5 text-xs text-white">
            <Layers className="w-4 h-4 shrink-0" />
            <span>
              Based on your context: <strong>{currentQ.ragContextSources.join(' | ')}</strong>
            </span>
          </div>
        )}
      </div>

      {/* ANSWER INPUT AREA & VOICE DICTATION */}
      {!currentRecord && (
        <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <label className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-indigo-600" />
              <span>Your Technical Response</span>
            </label>

            {/* Speech Dictation Button with Equalizer Wave Animation */}
            <button
              onClick={toggleSpeechRecognition}
              className={`flex items-center gap-2.5 px-4 py-2.5 rounded-2xl text-xs font-bold border transition-all cursor-pointer ${
                isListening
                  ? 'bg-rose-500 text-white border-rose-500 shadow-lg shadow-rose-500/30'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-500'
              }`}
            >
              {isListening ? (
                <>
                  <div className="flex items-center gap-0.5">
                    <span className="w-1 h-3 bg-white rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                    <span className="w-1 h-4 bg-white rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                    <span className="w-1 h-2 bg-white rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                  <MicOff className="w-4 h-4 text-white" />
                  <span>Listening... (Click to Stop)</span>
                </>
              ) : (
                <>
                  <Mic className="w-4 h-4 text-indigo-500" />
                  <span>Voice Dictation (STT)</span>
                </>
              )}
            </button>
          </div>

          {/* Real-time Dictation Speech Analytics Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 flex items-center gap-2.5">
              <Radio className="w-4 h-4 text-indigo-500 shrink-0" />
              <div>
                <span className="text-[10px] text-slate-400 font-bold block">Words</span>
                <span className="text-xs font-extrabold text-slate-900 dark:text-white">{metrics.words}</span>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 flex items-center gap-2.5">
              <Gauge className="w-4 h-4 text-emerald-500 shrink-0" />
              <div>
                <span className="text-[10px] text-slate-400 font-bold block">Pacing (WPM)</span>
                <span className="text-xs font-extrabold text-slate-900 dark:text-white">{metrics.wpm} WPM</span>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 flex items-center gap-2.5">
              <Activity className="w-4 h-4 text-amber-500 shrink-0" />
              <div>
                <span className="text-[10px] text-slate-400 font-bold block">Filler Words</span>
                <span
                  className={`text-xs font-extrabold ${metrics.fillerCount > 0 ? 'text-amber-500' : 'text-slate-900 dark:text-white'}`}
                >
                  {metrics.fillerCount}
                </span>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 flex items-center gap-2.5">
              <Clock className="w-4 h-4 text-purple-500 shrink-0" />
              <div>
                <span className="text-[10px] text-slate-400 font-bold block">Dictation Time</span>
                <span className="text-xs font-extrabold text-slate-900 dark:text-white">{speakingTime}s</span>
              </div>
            </div>
          </div>

          {/* Text Area */}
          <div className="relative">
            <textarea
              value={userAnswer}
              onChange={(e) => setUserAnswer(e.target.value)}
              rows={7}
              placeholder="Type or dictate your response. Detail your architectural choices, data structures, algorithms, edge-cases, and trade-offs..."
              className="w-full text-xs sm:text-sm p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none leading-relaxed font-sans"
            />

            {/* Interim Real-time Transcript Preview */}
            {interimTranscript && (
              <div className="absolute bottom-3 left-3 right-3 p-3 rounded-xl bg-indigo-950/90 text-indigo-200 text-xs border border-indigo-500/40 shadow-lg animate-pulse flex items-center gap-2">
                <Mic className="w-4 h-4 text-indigo-400 shrink-0" />
                <span>Dictating: "{interimTranscript}"</span>
              </div>
            )}
          </div>

          {/* Detected Filler Warning */}
          {metrics.uniqueFillers.length > 0 && (
            <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-700 dark:text-amber-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
              <span>
                Detected filler phrases: <strong>{metrics.uniqueFillers.join(', ')}</strong>. Try reducing filler words for clearer communication.
              </span>
            </div>
          )}

          {evalError && (
            <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300 font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{evalError}</span>
            </div>
          )}

          <button
            onClick={handleSubmitAnswer}
            disabled={isEvaluating}
            className="w-full py-4 rounded-2xl bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 hover:from-indigo-500 hover:to-pink-500 text-white font-extrabold text-sm shadow-xl shadow-indigo-600/25 flex items-center justify-center gap-2.5 transition-all cursor-pointer disabled:opacity-50"
          >
            {isEvaluating ? (
              <>
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>Evaluating Response with AI Senior Interviewer...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-5 h-5" />
                <span>Submit Answer for AI Evaluation</span>
              </>
            )}
          </button>
        </div>
      )}

      {/* EVALUATION FEEDBACK BREAKDOWN CARD */}
      {currentRecord && (
        <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
                <Award className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white font-heading">
                  AI Evaluation Breakdown
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Detailed technical correctness & improvement insights
                </p>
              </div>
            </div>

            <span className="px-4 py-1.5 rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-black text-base shadow-md shadow-indigo-600/20">
              Score: {currentRecord.overallQuestionScore}/100
            </span>
          </div>

          {/* Sub-Score Indicators */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60">
              <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Accuracy</span>
              <p className="text-xl font-black text-slate-900 dark:text-white font-heading">{currentRecord.accuracyScore}%</p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60">
              <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Communication</span>
              <p className="text-xl font-black text-slate-900 dark:text-white font-heading">{currentRecord.communicationScore}%</p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 col-span-2 sm:col-span-1">
              <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Verdict</span>
              <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400 truncate mt-1">
                {currentRecord.technicalCorrectness}
              </p>
            </div>
          </div>

          {/* Detailed Strengths & Audio Feedback Reader */}
          <div className="space-y-4">
            <div className="p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-extrabold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" /> Feedback & Strengths:
                </h4>
                <button
                  onClick={toggleReadFeedback}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold border border-emerald-500/30 transition-all cursor-pointer"
                >
                  {isPlayingFeedbackAudio ? <VolumeX className="w-3.5 h-3.5 text-rose-500" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-500" />}
                  <span>{isPlayingFeedbackAudio ? 'Stop' : 'Read Feedback'}</span>
                </button>
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                {currentRecord.detailedFeedback}
              </p>
            </div>

            {currentRecord.missingConcepts && currentRecord.missingConcepts.length > 0 && (
              <div className="p-5 rounded-2xl bg-amber-500/10 border border-amber-500/20 space-y-2">
                <h4 className="text-xs font-extrabold text-amber-700 dark:text-amber-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-500" /> Missing Key Concepts:
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {currentRecord.missingConcepts.map((item, idx) => (
                    <span
                      key={idx}
                      className="px-2.5 py-1 text-[10px] font-bold rounded-lg bg-white dark:bg-slate-800 text-amber-700 dark:text-amber-300 border border-amber-500/30"
                    >
                      • {item}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Gold Standard Sample Answer with Audio Reader */}
            <div className="p-5 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-extrabold text-indigo-700 dark:text-indigo-300 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-indigo-500" /> Gold-Standard Sample Answer:
                </h4>
                <button
                  onClick={toggleReadIdealAnswer}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-700 dark:text-indigo-300 text-[11px] font-bold border border-indigo-500/30 transition-all cursor-pointer"
                >
                  {isPlayingIdealAudio ? <VolumeX className="w-3.5 h-3.5 text-rose-500" /> : <Volume2 className="w-3.5 h-3.5 text-indigo-500" />}
                  <span>{isPlayingIdealAudio ? 'Stop' : 'Read Sample Answer'}</span>
                </button>
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed italic">
                "{currentRecord.idealSampleAnswer}"
              </p>
            </div>

            {/* Follow up question */}
            {followup && (
              <div className="p-5 rounded-2xl bg-slate-950 text-white border border-slate-800 space-y-1.5">
                <h4 className="text-xs font-extrabold text-indigo-400 flex items-center gap-2">
                  <HelpCircle className="w-4 h-4 text-indigo-400" /> Recommended Follow-Up Scenario:
                </h4>
                <p className="text-xs text-slate-200 font-medium leading-relaxed">{followup}</p>
              </div>
            )}
          </div>

          <button
            onClick={handleNextOrFinish}
            className="w-full py-4 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs shadow-xl shadow-indigo-600/30 flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <span>
              {currentIndex < questions.length - 1 ? 'Proceed to Next Question' : 'Complete Session & View Final Report'}
            </span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
