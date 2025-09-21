/**
 * Voice Assistant Test Page
 * Complete testing interface for Assembly AI integration
 */

import React, { useState, useRef, useEffect } from 'react';
import {
  Mic,
  MicOff,
  Volume2,
  CheckCircle,
  XCircle,
  AlertCircle,
  Settings,
  Download,
  Upload,
  RefreshCw
} from 'lucide-react';

export default function VoiceTestPage() {
  const [isRecording, setIsRecording] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [aiResponse, setAiResponse] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [audioUrl, setAudioUrl] = useState(null);
  const [apiStatus, setApiStatus] = useState({
    assemblyAI: 'checking',
    gemini: 'checking',
    murfAI: 'checking'
  });
  const [testResults, setTestResults] = useState([]);
  const [selectedVoice, setSelectedVoice] = useState('female-soft');
  const [volume, setVolume] = useState(1.0);
  const [speechRate, setSpeechRate] = useState(0.9);

  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const audioRef = useRef(null);

  useEffect(() => {
    checkAPIStatus();
  }, []);

  // Check API status
  const checkAPIStatus = async () => {
    try {
      // Check Assembly AI
      const assemblyRes = await fetch('http://localhost:5000/api/assembly/test');
      const assemblyData = await assemblyRes.json();

      // Check backend health
      const healthRes = await fetch('http://localhost:5000/health');
      const healthData = await healthRes.json();

      setApiStatus({
        assemblyAI: assemblyData.configured ? 'connected' : 'not-configured',
        gemini: healthData.status === 'UP' ? 'connected' : 'error',
        murfAI: 'checking'
      });
    } catch (error) {
      console.error('API status check failed:', error);
      setApiStatus({
        assemblyAI: 'error',
        gemini: 'error',
        murfAI: 'error'
      });
    }
  };

  // Start recording
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });

      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: 'audio/webm'
      });

      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        const url = URL.createObjectURL(blob);
        setAudioUrl(url);
        processAudio(blob);

        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);

      addTestResult('Recording started', 'info');
    } catch (error) {
      console.error('Failed to start recording:', error);
      addTestResult(`Recording failed: ${error.message}`, 'error');
    }
  };

  // Stop recording
  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      addTestResult('Recording stopped', 'info');
    }
  };

  // Process audio with Assembly AI
  const processAudio = async (audioBlob) => {
    setIsProcessing(true);
    setTranscript('');
    setAiResponse('');

    try {
      const formData = new FormData();
      formData.append('audio', audioBlob, 'recording.webm');
      formData.append('userId', 'test-user');

      addTestResult('Sending audio to Assembly AI...', 'info');

      const response = await fetch('http://localhost:5000/api/assembly/transcribe', {
        method: 'POST',
        body: formData
      });

      const data = await response.json();

      if (data.success) {
        setTranscript(data.transcript || 'No transcript available');
        setAiResponse(data.aiResponse || 'No AI response available');

        addTestResult(`Transcription successful (confidence: ${data.confidence || 'N/A'})`, 'success');

        if (data.alerts && data.alerts.length > 0) {
          addTestResult(`Alerts detected: ${JSON.stringify(data.alerts)}`, 'warning');
        }

        // Speak the response
        if (data.aiResponse) {
          await speakResponse(data.aiResponse);
        }
      } else {
        addTestResult(`Transcription failed: ${data.message}`, 'error');
        setTranscript('Transcription failed');
        setAiResponse(data.fallbackResponse || 'Please try again');
      }
    } catch (error) {
      console.error('Processing error:', error);
      addTestResult(`Processing error: ${error.message}`, 'error');
      setTranscript('Error occurred');
      setAiResponse('Sorry, something went wrong');
    } finally {
      setIsProcessing(false);
    }
  };

  // Speak response using browser TTS or Murf AI
  const speakResponse = async (text) => {
    try {
      // Use browser's speech synthesis as fallback
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = speechRate;
      utterance.volume = volume;
      utterance.pitch = 1.0;

      // Select voice
      const voices = window.speechSynthesis.getVoices();
      const femaleVoice = voices.find(v => v.name.includes('Female') || v.name.includes('female'));
      if (femaleVoice) {
        utterance.voice = femaleVoice;
      }

      window.speechSynthesis.speak(utterance);
      addTestResult('Speaking response using browser TTS', 'info');
    } catch (error) {
      console.error('TTS error:', error);
      addTestResult(`TTS error: ${error.message}`, 'error');
    }
  };

  // Add test result
  const addTestResult = (message, type) => {
    const timestamp = new Date().toLocaleTimeString();
    setTestResults(prev => [{
      message,
      type,
      timestamp
    }, ...prev].slice(0, 10));
  };

  // Test with sample text
  const testWithSampleText = async () => {
    const sampleTexts = [
      "Hello, can you help me with my medication?",
      "I need to schedule a doctor's appointment",
      "What time should I take my medicine?",
      "I'm feeling a bit dizzy today",
      "Can you remind me to call my daughter?"
    ];

    const randomText = sampleTexts[Math.floor(Math.random() * sampleTexts.length)];
    setTranscript(randomText);

    addTestResult(`Testing with: "${randomText}"`, 'info');

    // Simulate API response
    setIsProcessing(true);
    setTimeout(() => {
      setAiResponse("I'll help you with that. Let me check the details for you.");
      setIsProcessing(false);
      speakResponse("I'll help you with that. Let me check the details for you.");
    }, 1500);
  };

  // Download test logs
  const downloadLogs = () => {
    const logs = {
      timestamp: new Date().toISOString(),
      apiStatus,
      testResults,
      settings: {
        selectedVoice,
        volume,
        speechRate
      }
    };

    const blob = new Blob([JSON.stringify(logs, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `voice-test-logs-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Get status icon
  const getStatusIcon = (status) => {
    switch (status) {
      case 'connected':
        return <CheckCircle className="w-5 h-5 text-green-500" />;
      case 'not-configured':
        return <AlertCircle className="w-5 h-5 text-yellow-500" />;
      case 'error':
        return <XCircle className="w-5 h-5 text-red-500" />;
      default:
        return <RefreshCw className="w-5 h-5 text-gray-400 animate-spin" />;
    }
  };

  // Get result icon
  const getResultIcon = (type) => {
    switch (type) {
      case 'success':
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'error':
        return <XCircle className="w-4 h-4 text-red-500" />;
      case 'warning':
        return <AlertCircle className="w-4 h-4 text-yellow-500" />;
      default:
        return <AlertCircle className="w-4 h-4 text-blue-500" />;
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-pink-50 to-yellow-50 p-8">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-4xl font-bold text-center mb-8 bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
          Voice Assistant Test Center
        </h1>

        {/* API Status Panel */}
        <div className="bg-white rounded-2xl shadow-xl p-6 mb-8">
          <h2 className="text-xl font-semibold mb-4 flex items-center">
            <Settings className="w-5 h-5 mr-2" />
            API Configuration Status
          </h2>
          <div className="grid grid-cols-3 gap-4">
            <div className="bg-gray-50 rounded-lg p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="font-medium">Assembly AI</span>
                {getStatusIcon(apiStatus.assemblyAI)}
              </div>
              <p className="text-sm text-gray-600">
                {apiStatus.assemblyAI === 'connected' ? 'Ready' :
                 apiStatus.assemblyAI === 'not-configured' ? 'Add API Key' : 'Connection Error'}
              </p>
            </div>
            <div className="bg-gray-50 rounded-lg p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="font-medium">Gemini AI</span>
                {getStatusIcon(apiStatus.gemini)}
              </div>
              <p className="text-sm text-gray-600">
                {apiStatus.gemini === 'connected' ? 'Ready' : 'Not Available'}
              </p>
            </div>
            <div className="bg-gray-50 rounded-lg p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="font-medium">Murf AI</span>
                {getStatusIcon(apiStatus.murfAI)}
              </div>
              <p className="text-sm text-gray-600">
                {apiStatus.murfAI === 'connected' ? 'Ready' : 'Using Browser TTS'}
              </p>
            </div>
          </div>
          <button
            onClick={checkAPIStatus}
            className="mt-4 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition flex items-center"
          >
            <RefreshCw className="w-4 h-4 mr-2" />
            Refresh Status
          </button>
        </div>

        {/* Main Test Interface */}
        <div className="grid grid-cols-2 gap-8">
          {/* Recording Panel */}
          <div className="bg-white rounded-2xl shadow-xl p-6">
            <h2 className="text-xl font-semibold mb-6">Voice Input</h2>

            <div className="flex flex-col items-center space-y-6">
              <button
                onClick={isRecording ? stopRecording : startRecording}
                disabled={isProcessing}
                className={`w-32 h-32 rounded-full transition-all transform hover:scale-105 flex items-center justify-center ${
                  isRecording
                    ? 'bg-red-500 hover:bg-red-600 animate-pulse'
                    : 'bg-blue-500 hover:bg-blue-600'
                } ${isProcessing ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                {isRecording ? (
                  <MicOff className="w-12 h-12 text-white" />
                ) : (
                  <Mic className="w-12 h-12 text-white" />
                )}
              </button>

              <p className="text-center text-gray-600">
                {isRecording ? 'Recording... Click to stop' :
                 isProcessing ? 'Processing...' :
                 'Click to start recording'}
              </p>

              {audioUrl && (
                <audio ref={audioRef} controls src={audioUrl} className="w-full" />
              )}

              <button
                onClick={testWithSampleText}
                disabled={isProcessing || isRecording}
                className="px-6 py-3 bg-purple-500 text-white rounded-lg hover:bg-purple-600 transition disabled:opacity-50"
              >
                Test with Sample Text
              </button>
            </div>

            {/* Voice Settings */}
            <div className="mt-6 space-y-4 border-t pt-4">
              <div>
                <label className="text-sm font-medium text-gray-700">Speech Rate</label>
                <input
                  type="range"
                  min="0.5"
                  max="1.5"
                  step="0.1"
                  value={speechRate}
                  onChange={(e) => setSpeechRate(parseFloat(e.target.value))}
                  className="w-full"
                />
                <span className="text-xs text-gray-500">{speechRate}x</span>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700">Volume</label>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.1"
                  value={volume}
                  onChange={(e) => setVolume(parseFloat(e.target.value))}
                  className="w-full"
                />
                <span className="text-xs text-gray-500">{Math.round(volume * 100)}%</span>
              </div>
            </div>
          </div>

          {/* Results Panel */}
          <div className="bg-white rounded-2xl shadow-xl p-6">
            <h2 className="text-xl font-semibold mb-6">Results</h2>

            <div className="space-y-4">
              <div>
                <h3 className="font-medium text-gray-700 mb-2">Transcript:</h3>
                <div className="bg-gray-50 rounded-lg p-4 min-h-[100px]">
                  <p className="text-gray-800">
                    {transcript || 'No transcript yet...'}
                  </p>
                </div>
              </div>

              <div>
                <h3 className="font-medium text-gray-700 mb-2">AI Response:</h3>
                <div className="bg-blue-50 rounded-lg p-4 min-h-[100px]">
                  <p className="text-gray-800">
                    {aiResponse || 'No response yet...'}
                  </p>
                </div>
              </div>

              <button
                onClick={() => speakResponse(aiResponse)}
                disabled={!aiResponse}
                className="px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition disabled:opacity-50 flex items-center"
              >
                <Volume2 className="w-4 h-4 mr-2" />
                Replay Response
              </button>
            </div>
          </div>
        </div>

        {/* Test Logs */}
        <div className="bg-white rounded-2xl shadow-xl p-6 mt-8">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-semibold">Test Logs</h2>
            <button
              onClick={downloadLogs}
              className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition flex items-center"
            >
              <Download className="w-4 h-4 mr-2" />
              Download Logs
            </button>
          </div>

          <div className="space-y-2 max-h-64 overflow-y-auto">
            {testResults.length === 0 ? (
              <p className="text-gray-500">No test results yet...</p>
            ) : (
              testResults.map((result, index) => (
                <div key={index} className="flex items-start space-x-2 p-2 bg-gray-50 rounded">
                  {getResultIcon(result.type)}
                  <div className="flex-1">
                    <p className="text-sm">{result.message}</p>
                    <p className="text-xs text-gray-500">{result.timestamp}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Setup Instructions */}
        {apiStatus.assemblyAI === 'not-configured' && (
          <div className="bg-yellow-50 rounded-2xl shadow-xl p-6 mt-8 border border-yellow-200">
            <h2 className="text-xl font-semibold mb-4 text-yellow-800">
              Assembly AI Setup Required
            </h2>
            <ol className="space-y-2 text-yellow-700">
              <li>1. Sign up at <a href="https://www.assemblyai.com" target="_blank" className="text-blue-600 underline">assemblyai.com</a></li>
              <li>2. Get your API key from the dashboard</li>
              <li>3. Add to backend/.env file: <code className="bg-yellow-100 px-2 py-1 rounded">ASSEMBLYAI_API_KEY=your_key_here</code></li>
              <li>4. Restart the backend server</li>
            </ol>
          </div>
        )}
      </div>
    </div>
  );
}