/**
 * Comprehensive Speech-to-Text Test Page
 * Tests all providers and browser fallback
 */

import React, { useState, useRef, useEffect } from 'react';
import {
  Mic,
  MicOff,
  CheckCircle,
  XCircle,
  AlertCircle,
  Download,
  Globe,
  Server,
  Settings,
  Volume2,
  FileAudio,
  Shield
} from 'lucide-react';

export default function SpeechTestPage() {
  const [isRecording, setIsRecording] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [providers, setProviders] = useState({});
  const [selectedProvider, setSelectedProvider] = useState('browser');
  const [permissionStatus, setPermissionStatus] = useState('unknown');
  const [audioDevices, setAudioDevices] = useState([]);
  const [selectedDevice, setSelectedDevice] = useState('default');
  const [testResults, setTestResults] = useState([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [volumeLevel, setVolumeLevel] = useState(0);
  const [language, setLanguage] = useState('en-US');
  const [micPermissions, setMicPermissions] = useState(null);
  const [speechRecognition, setSpeechRecognition] = useState(null);

  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const volumeIntervalRef = useRef(null);

  useEffect(() => {
    // Dynamic imports for browser-only utilities
    const loadUtilities = async () => {
      const { default: getMicrophonePermissions } = await import('../utils/microphonePermissions');
      const { default: browserSpeechRecognition } = await import('../utils/browserSpeechRecognition');
      setMicPermissions(getMicrophonePermissions());
      setSpeechRecognition(browserSpeechRecognition);
    };

    if (typeof window !== 'undefined') {
      loadUtilities();
    }
  }, []);

  useEffect(() => {
    if (micPermissions && speechRecognition) {
      checkProviders();
      checkMicPermission();
      initBrowserRecognition();
    }
  }, [micPermissions, speechRecognition]);

  // Check available providers
  const checkProviders = async () => {
    try {
      const response = await fetch('http://localhost:5000/api/speech/providers');
      const data = await response.json();
      setProviders(data);

      // Select first available provider or browser
      if (data.defaultProvider) {
        setSelectedProvider(data.defaultProvider);
      }

      addTestResult('Checked speech providers', 'info');
    } catch (error) {
      console.error('Failed to check providers:', error);
      addTestResult('Failed to check providers', 'error');
    }
  };

  // Check microphone permission
  const checkMicPermission = async () => {
    if (!micPermissions) return;

    const status = await micPermissions.checkPermissionStatus();
    setPermissionStatus(status);

    if (status === 'granted') {
      const devices = await micPermissions.getAudioDevices();
      setAudioDevices(devices);
    }
  };

  // Request microphone permission
  const requestMicPermission = async () => {
    if (!micPermissions) return;
    const result = await micPermissions.requestPermission();

    if (result.granted) {
      setPermissionStatus('granted');
      const devices = await micPermissions.getAudioDevices();
      setAudioDevices(devices);
      addTestResult('Microphone permission granted', 'success');
    } else {
      setPermissionStatus('denied');
      addTestResult(`Permission denied: ${result.error.message}`, 'error');
    }
  };

  // Initialize browser speech recognition
  const initBrowserRecognition = () => {
    if (!speechRecognition || !speechRecognition.isSupported) {
      addTestResult('Browser speech recognition not supported', 'warning');
      return;
    }

    speechRecognition.initialize({
      continuous: false,
      interimResults: true,
      language
    });

    // Set up callbacks
    speechRecognition.on('result', (results) => {
      const latest = results[results.length - 1];
      if (latest.isFinal) {
        setTranscript(latest.transcript);
        addTestResult(`Browser recognition: ${latest.transcript}`, 'success');
      } else {
        setTranscript(latest.transcript + ' (listening...)');
      }
    });

    speechRecognition.on('error', (error) => {
      addTestResult(`Browser recognition error: ${error.message}`, 'error');
    });

    speechRecognition.on('end', () => {
      setIsRecording(false);
    });
  };

  // Start recording
  const startRecording = async () => {
    if (permissionStatus !== 'granted') {
      await requestMicPermission();
      if (permissionStatus !== 'granted') return;
    }

    setTranscript('');
    setIsRecording(true);

    if (selectedProvider === 'browser') {
      // Use browser speech recognition
      if (speechRecognition) {
        speechRecognition.setLanguage(language);
        speechRecognition.start();
      }
      addTestResult('Started browser speech recognition', 'info');
    } else {
      // Use MediaRecorder for server providers
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            deviceId: selectedDevice !== 'default' ? { exact: selectedDevice } : undefined,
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
          processAudioWithServer(blob);
          stream.getTracks().forEach(track => track.stop());
        };

        mediaRecorder.start();
        startVolumeMonitoring(stream);
        addTestResult('Started recording for server processing', 'info');
      } catch (error) {
        console.error('Recording error:', error);
        addTestResult(`Recording error: ${error.message}`, 'error');
        setIsRecording(false);
      }
    }
  };

  // Stop recording
  const stopRecording = () => {
    if (selectedProvider === 'browser') {
      if (speechRecognition) {
        speechRecognition.stop();
      }
    } else if (mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      stopVolumeMonitoring();
    }
    setIsRecording(false);
  };

  // Start volume monitoring
  const startVolumeMonitoring = (stream) => {
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const analyser = audioContext.createAnalyser();
    const microphone = audioContext.createMediaStreamSource(stream);
    const dataArray = new Uint8Array(analyser.frequencyBinCount);

    analyser.smoothingTimeConstant = 0.8;
    analyser.fftSize = 1024;
    microphone.connect(analyser);

    volumeIntervalRef.current = setInterval(() => {
      analyser.getByteFrequencyData(dataArray);
      const volume = dataArray.reduce((a, b) => a + b) / dataArray.length;
      setVolumeLevel(Math.min(100, Math.round((volume / 255) * 100)));
    }, 100);
  };

  // Stop volume monitoring
  const stopVolumeMonitoring = () => {
    if (volumeIntervalRef.current) {
      clearInterval(volumeIntervalRef.current);
      volumeIntervalRef.current = null;
    }
    setVolumeLevel(0);
  };

  // Process audio with server
  const processAudioWithServer = async (audioBlob) => {
    setIsProcessing(true);

    try {
      const formData = new FormData();
      formData.append('audio', audioBlob, 'recording.webm');
      formData.append('provider', selectedProvider !== 'auto' ? selectedProvider : '');
      formData.append('language', language);

      addTestResult(`Sending to server (provider: ${selectedProvider})...`, 'info');

      const response = await fetch('http://localhost:5000/api/speech/transcribe', {
        method: 'POST',
        body: formData
      });

      const data = await response.json();

      if (data.success) {
        setTranscript(data.transcript);
        addTestResult(
          `Server transcription successful (${data.provider}, confidence: ${data.confidence?.toFixed(2) || 'N/A'})`,
          'success'
        );
      } else {
        addTestResult(`Server transcription failed: ${data.message}`, 'error');
      }
    } catch (error) {
      console.error('Server processing error:', error);
      addTestResult(`Server error: ${error.message}`, 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  // Test microphone
  const testMicrophone = async () => {
    if (!micPermissions) return;
    const result = await micPermissions.testMicrophone(
      (data) => {
        setVolumeLevel(data.volume);
        if (data.isActive) {
          addTestResult(`Microphone active (volume: ${data.volume})`, 'info');
        }
      },
      3000
    );

    if (!result.success) {
      addTestResult(`Microphone test failed: ${result.error}`, 'error');
    }
  };

  // Add test result
  const addTestResult = (message, type) => {
    const timestamp = new Date().toLocaleTimeString();
    setTestResults(prev => [{
      message,
      type,
      timestamp
    }, ...prev].slice(0, 15));
  };

  // Get permission instructions
  const getPermissionInstructions = () => {
    if (!micPermissions) return { browser: 'Unknown', instructions: [] };
    return micPermissions.getPermissionInstructions();
  };

  // Get status icon
  const getStatusIcon = (status) => {
    if (status === true || status === 'granted' || status === 'connected') {
      return <CheckCircle className="w-5 h-5 text-green-500" />;
    } else if (status === false || status === 'denied') {
      return <XCircle className="w-5 h-5 text-red-500" />;
    } else {
      return <AlertCircle className="w-5 h-5 text-yellow-500" />;
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50 p-8">
      <div className="max-w-7xl mx-auto">
        <h1 className="text-4xl font-bold text-center mb-8 bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
          Speech-to-Text Complete Test Suite
        </h1>

        {/* System Status */}
        <div className="bg-white rounded-2xl shadow-xl p-6 mb-8">
          <h2 className="text-xl font-semibold mb-4 flex items-center">
            <Shield className="w-5 h-5 mr-2" />
            System Status
          </h2>
          <div className="grid grid-cols-3 gap-4">
            <div className="bg-gray-50 rounded-lg p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="font-medium">Microphone Permission</span>
                {getStatusIcon(permissionStatus === 'granted')}
              </div>
              <p className="text-sm text-gray-600 capitalize">{permissionStatus}</p>
              {permissionStatus !== 'granted' && (
                <button
                  onClick={requestMicPermission}
                  className="mt-2 px-3 py-1 bg-blue-500 text-white text-sm rounded hover:bg-blue-600"
                >
                  Request Permission
                </button>
              )}
            </div>
            <div className="bg-gray-50 rounded-lg p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="font-medium">Browser Support</span>
                {getStatusIcon(speechRecognition?.isSupported)}
              </div>
              <p className="text-sm text-gray-600">
                {speechRecognition?.getBrowserInfo?.()?.browser || 'Loading...'}
              </p>
            </div>
            <div className="bg-gray-50 rounded-lg p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="font-medium">Server Connection</span>
                {getStatusIcon(Object.keys(providers).length > 0)}
              </div>
              <p className="text-sm text-gray-600">
                {providers.defaultProvider || 'No provider configured'}
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-8">
          {/* Recording Controls */}
          <div className="bg-white rounded-2xl shadow-xl p-6">
            <h2 className="text-xl font-semibold mb-6 flex items-center">
              <Mic className="w-5 h-5 mr-2" />
              Recording Controls
            </h2>

            {/* Provider Selection */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Speech Provider
              </label>
              <select
                value={selectedProvider}
                onChange={(e) => setSelectedProvider(e.target.value)}
                className="w-full px-4 py-2 border rounded-lg"
                disabled={isRecording}
              >
                <option value="browser">Browser (Web Speech API)</option>
                <option value="auto">Server (Auto-select)</option>
                {providers.providers && Object.entries(providers.providers).map(([key, provider]) => (
                  <option key={key} value={key} disabled={!provider.enabled}>
                    {key.charAt(0).toUpperCase() + key.slice(1)} {!provider.enabled && '(Not configured)'}
                  </option>
                ))}
              </select>
            </div>

            {/* Language Selection */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Language
              </label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full px-4 py-2 border rounded-lg"
                disabled={isRecording}
              >
                <option value="en-US">English (US)</option>
                <option value="en-GB">English (UK)</option>
                <option value="es-ES">Spanish</option>
                <option value="fr-FR">French</option>
                <option value="de-DE">German</option>
                <option value="it-IT">Italian</option>
                <option value="pt-BR">Portuguese</option>
                <option value="ja-JP">Japanese</option>
                <option value="ko-KR">Korean</option>
                <option value="zh-CN">Chinese</option>
              </select>
            </div>

            {/* Microphone Selection */}
            {audioDevices.length > 0 && (
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Microphone
                </label>
                <select
                  value={selectedDevice}
                  onChange={(e) => setSelectedDevice(e.target.value)}
                  className="w-full px-4 py-2 border rounded-lg"
                  disabled={isRecording}
                >
                  <option value="default">Default</option>
                  {audioDevices.map(device => (
                    <option key={device.id} value={device.id}>
                      {device.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Volume Meter */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Volume Level
              </label>
              <div className="w-full bg-gray-200 rounded-full h-4">
                <div
                  className="bg-green-500 h-4 rounded-full transition-all duration-100"
                  style={{ width: `${volumeLevel}%` }}
                />
              </div>
              <button
                onClick={testMicrophone}
                className="mt-2 text-sm text-blue-600 hover:underline"
              >
                Test Microphone (3 seconds)
              </button>
            </div>

            {/* Record Button */}
            <div className="flex justify-center">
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
            </div>

            <p className="text-center mt-4 text-gray-600">
              {isRecording ? 'Recording... Click to stop' :
               isProcessing ? 'Processing...' :
               'Click to start recording'}
            </p>
          </div>

          {/* Transcript & Results */}
          <div className="bg-white rounded-2xl shadow-xl p-6">
            <h2 className="text-xl font-semibold mb-6 flex items-center">
              <FileAudio className="w-5 h-5 mr-2" />
              Transcript
            </h2>

            <div className="bg-gray-50 rounded-lg p-6 min-h-[200px]">
              {transcript ? (
                <p className="text-gray-800 text-lg">{transcript}</p>
              ) : (
                <p className="text-gray-400 italic">No transcript yet...</p>
              )}
            </div>

            {/* API Keys Status */}
            {providers.missingKeys && providers.missingKeys.length > 0 && (
              <div className="mt-6 p-4 bg-yellow-50 rounded-lg border border-yellow-200">
                <h3 className="font-medium text-yellow-800 mb-2">
                  Available API Providers (Need Configuration)
                </h3>
                <ul className="space-y-2 text-sm">
                  {providers.missingKeys.map(key => (
                    <li key={key.provider} className="flex items-center justify-between">
                      <span className="text-yellow-700">{key.provider}</span>
                      <a
                        href={key.signupUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:underline"
                      >
                        Get API Key
                      </a>
                    </li>
                  ))}
                </ul>
                <p className="text-xs text-yellow-600 mt-2">
                  Add to backend/.env: {providers.missingKeys[0]?.envVar}=your_key
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Test Results Log */}
        <div className="bg-white rounded-2xl shadow-xl p-6 mt-8">
          <h2 className="text-xl font-semibold mb-4 flex items-center">
            <Settings className="w-5 h-5 mr-2" />
            Test Results
          </h2>

          <div className="space-y-2 max-h-64 overflow-y-auto">
            {testResults.length === 0 ? (
              <p className="text-gray-500">No test results yet...</p>
            ) : (
              testResults.map((result, index) => (
                <div key={index} className="flex items-start space-x-2 p-2 bg-gray-50 rounded">
                  {result.type === 'success' && <CheckCircle className="w-4 h-4 text-green-500 mt-0.5" />}
                  {result.type === 'error' && <XCircle className="w-4 h-4 text-red-500 mt-0.5" />}
                  {result.type === 'warning' && <AlertCircle className="w-4 h-4 text-yellow-500 mt-0.5" />}
                  {result.type === 'info' && <AlertCircle className="w-4 h-4 text-blue-500 mt-0.5" />}
                  <div className="flex-1">
                    <p className="text-sm">{result.message}</p>
                    <p className="text-xs text-gray-500">{result.timestamp}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Permission Instructions */}
        {permissionStatus === 'denied' && (
          <div className="bg-red-50 rounded-2xl shadow-xl p-6 mt-8 border border-red-200">
            <h2 className="text-xl font-semibold mb-4 text-red-800">
              Microphone Permission Required
            </h2>
            <p className="text-red-700 mb-4">
              Browser: {getPermissionInstructions().browser}
            </p>
            <ol className="space-y-2 text-red-600">
              {getPermissionInstructions().instructions.map((step, index) => (
                <li key={index}>{index + 1}. {step}</li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </div>
  );
}