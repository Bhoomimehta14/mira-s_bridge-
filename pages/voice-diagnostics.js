/**
 * Mira's Bridge Voice Diagnostics Page
 * Comprehensive voice testing with elderly-friendly interface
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
  Phone,
  Heart,
  Shield,
  Headphones
} from 'lucide-react';

export default function VoiceDiagnosticsPage() {
  const [isRecording, setIsRecording] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [permissionStatus, setPermissionStatus] = useState('unknown');
  const [audioDevices, setAudioDevices] = useState([]);
  const [selectedDevice, setSelectedDevice] = useState('default');
  const [testResults, setTestResults] = useState([]);
  const [volumeLevel, setVolumeLevel] = useState(0);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [speechRecognition, setSpeechRecognition] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [browserInfo, setBrowserInfo] = useState({});

  const mediaRecorderRef = useRef(null);
  const volumeIntervalRef = useRef(null);
  const recognitionRef = useRef(null);

  useEffect(() => {
    initializeVoiceDiagnostics();
  }, []);

  // Initialize voice diagnostics
  const initializeVoiceDiagnostics = async () => {
    // Check browser info
    const browser = getBrowserInfo();
    setBrowserInfo(browser);
    addTestResult(`Browser: ${browser.name} ${browser.version}`, 'info');

    // Check voice support
    if (typeof window !== 'undefined') {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

      if (SpeechRecognition) {
        setVoiceSupported(true);
        const recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.lang = 'en-US';

        recognition.onstart = () => {
          setIsRecording(true);
          addTestResult('Voice recognition started', 'success');
        };

        recognition.onresult = (event) => {
          let interim = '';
          let final = '';

          for (let i = event.resultIndex; i < event.results.length; i++) {
            const transcript = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
              final += transcript;
            } else {
              interim += transcript;
            }
          }

          if (final) {
            setTranscript(final);
            addTestResult(`Recognized: "${final}"`, 'success');
          } else if (interim) {
            setTranscript(interim + ' (listening...)');
          }
        };

        recognition.onerror = (event) => {
          addTestResult(`Voice error: ${event.error}`, 'error');
          setIsRecording(false);
        };

        recognition.onend = () => {
          setIsRecording(false);
          addTestResult('Voice recognition ended', 'info');
        };

        recognitionRef.current = recognition;
        setSpeechRecognition(recognition);
        addTestResult('Voice recognition initialized', 'success');
      } else {
        addTestResult('Voice recognition not supported in this browser', 'error');
      }

      // Check text-to-speech
      if ('speechSynthesis' in window) {
        addTestResult('Text-to-speech supported', 'success');
      } else {
        addTestResult('Text-to-speech not supported', 'error');
      }
    }

    // Check microphone permission
    checkMicrophonePermission();
  };

  // Get browser information
  const getBrowserInfo = () => {
    const userAgent = navigator.userAgent;
    let browser = { name: 'Unknown', version: 'Unknown' };

    if (userAgent.includes('Chrome') && !userAgent.includes('Edge')) {
      browser.name = 'Chrome';
      browser.version = userAgent.match(/Chrome\/(\d+)/)?.[1] || 'Unknown';
    } else if (userAgent.includes('Firefox')) {
      browser.name = 'Firefox';
      browser.version = userAgent.match(/Firefox\/(\d+)/)?.[1] || 'Unknown';
    } else if (userAgent.includes('Safari') && !userAgent.includes('Chrome')) {
      browser.name = 'Safari';
      browser.version = userAgent.match(/Version\/(\d+)/)?.[1] || 'Unknown';
    } else if (userAgent.includes('Edge')) {
      browser.name = 'Edge';
      browser.version = userAgent.match(/Edge\/(\d+)/)?.[1] || 'Unknown';
    }

    return browser;
  };

  // Check microphone permission
  const checkMicrophonePermission = async () => {
    try {
      if (navigator.permissions) {
        const result = await navigator.permissions.query({ name: 'microphone' });
        setPermissionStatus(result.state);
        addTestResult(`Microphone permission: ${result.state}`,
          result.state === 'granted' ? 'success' : 'warning');

        if (result.state === 'granted') {
          await getAudioDevices();
        }
      } else {
        addTestResult('Permissions API not supported', 'warning');
      }
    } catch (error) {
      addTestResult(`Permission check failed: ${error.message}`, 'error');
    }
  };

  // Request microphone permission
  const requestMicrophonePermission = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });

      setPermissionStatus('granted');
      addTestResult('Microphone permission granted', 'success');

      // Get available devices
      await getAudioDevices();

      // Clean up stream
      stream.getTracks().forEach(track => track.stop());

    } catch (error) {
      setPermissionStatus('denied');
      addTestResult(`Permission denied: ${error.message}`, 'error');
    }
  };

  // Get available audio devices
  const getAudioDevices = async () => {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const audioInputs = devices.filter(device => device.kind === 'audioinput');

      setAudioDevices(audioInputs);
      addTestResult(`Found ${audioInputs.length} microphone(s)`, 'success');

      audioInputs.forEach((device, index) => {
        addTestResult(`Device ${index + 1}: ${device.label || 'Unnamed device'}`, 'info');
      });
    } catch (error) {
      addTestResult(`Failed to get devices: ${error.message}`, 'error');
    }
  };

  // Start voice recording test
  const startVoiceTest = () => {
    if (!voiceSupported || !recognitionRef.current) {
      addTestResult('Voice recognition not available', 'error');
      return;
    }

    if (permissionStatus !== 'granted') {
      addTestResult('Please grant microphone permission first', 'warning');
      return;
    }

    try {
      setTranscript('');
      recognitionRef.current.start();
      addTestResult('Say something like: "Hello Grandma Bridge"', 'info');
    } catch (error) {
      addTestResult(`Failed to start voice test: ${error.message}`, 'error');
    }
  };

  // Stop voice recording
  const stopVoiceTest = () => {
    if (recognitionRef.current && isRecording) {
      recognitionRef.current.stop();
    }
  };

  // Test microphone volume
  const testMicrophoneVolume = async () => {
    if (permissionStatus !== 'granted') {
      addTestResult('Please grant microphone permission first', 'warning');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          deviceId: selectedDevice !== 'default' ? { exact: selectedDevice } : undefined
        }
      });

      const audioContext = new (window.AudioContext || window.webkitAudioContext)();
      const analyser = audioContext.createAnalyser();
      const microphone = audioContext.createMediaStreamSource(stream);
      const dataArray = new Uint8Array(analyser.frequencyBinCount);

      analyser.smoothingTimeConstant = 0.8;
      analyser.fftSize = 1024;
      microphone.connect(analyser);

      addTestResult('Microphone volume test started (5 seconds)', 'info');

      volumeIntervalRef.current = setInterval(() => {
        analyser.getByteFrequencyData(dataArray);
        const volume = dataArray.reduce((a, b) => a + b) / dataArray.length;
        const normalizedVolume = Math.min(100, Math.round((volume / 255) * 100));
        setVolumeLevel(normalizedVolume);
      }, 100);

      // Stop after 5 seconds
      setTimeout(() => {
        clearInterval(volumeIntervalRef.current);
        microphone.disconnect();
        analyser.disconnect();
        audioContext.close();
        stream.getTracks().forEach(track => track.stop());
        setVolumeLevel(0);
        addTestResult('Microphone volume test completed', 'success');
      }, 5000);

    } catch (error) {
      addTestResult(`Volume test failed: ${error.message}`, 'error');
    }
  };

  // Test text-to-speech
  const testTextToSpeech = () => {
    if (!('speechSynthesis' in window)) {
      addTestResult('Text-to-speech not supported', 'error');
      return;
    }

    const text = "Hello! This is Mira's Bridge voice assistant. I can help you with reminders, health monitoring, and staying connected with family.";
    const utterance = new SpeechSynthesisUtterance(text);

    utterance.rate = 0.8; // Slower for elderly users
    utterance.pitch = 1.0;
    utterance.volume = 1.0;

    // Try to use a female voice
    const voices = window.speechSynthesis.getVoices();
    const femaleVoice = voices.find(voice =>
      voice.name.toLowerCase().includes('female') ||
      voice.name.toLowerCase().includes('samantha') ||
      voice.name.toLowerCase().includes('victoria')
    );

    if (femaleVoice) {
      utterance.voice = femaleVoice;
      addTestResult(`Using voice: ${femaleVoice.name}`, 'info');
    }

    utterance.onstart = () => {
      addTestResult('Text-to-speech started', 'success');
    };

    utterance.onend = () => {
      addTestResult('Text-to-speech completed', 'success');
    };

    utterance.onerror = (event) => {
      addTestResult(`Text-to-speech error: ${event.error}`, 'error');
    };

    window.speechSynthesis.speak(utterance);
  };

  // Test backend speech API
  const testBackendSpeech = async () => {
    setIsProcessing(true);

    try {
      addTestResult('Testing backend speech API...', 'info');

      const response = await fetch('http://localhost:5000/api/speech/providers');
      const data = await response.json();

      if (data.success) {
        addTestResult('Backend speech API connected', 'success');

        const enabledProviders = Object.entries(data.providers)
          .filter(([_, provider]) => provider.enabled)
          .map(([name, _]) => name);

        if (enabledProviders.length > 0) {
          addTestResult(`Available providers: ${enabledProviders.join(', ')}`, 'success');
        } else {
          addTestResult('No speech providers configured (browser fallback available)', 'warning');
        }
      } else {
        addTestResult('Backend speech API not available', 'error');
      }
    } catch (error) {
      addTestResult(`Backend test failed: ${error.message}`, 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  // Add test result
  const addTestResult = (message, type) => {
    const timestamp = new Date().toLocaleTimeString();
    setTestResults(prev => [{
      id: Date.now(),
      message,
      type,
      timestamp
    }, ...prev].slice(0, 20));
  };

  // Clear test results
  const clearResults = () => {
    setTestResults([]);
    setTranscript('');
    setVolumeLevel(0);
  };

  // Get status icon
  const getStatusIcon = (status) => {
    switch (status) {
      case 'granted':
      case true:
        return <CheckCircle className="w-5 h-5 text-green-500" />;
      case 'denied':
      case false:
        return <XCircle className="w-5 h-5 text-red-500" />;
      default:
        return <AlertCircle className="w-5 h-5 text-yellow-500" />;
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
    <div className="min-h-screen bg-gradient-to-br from-linen via-cream to-parchment">
      {/* Header */}
      <div className="bg-linen/95 shadow-sm border-b border-bronze/40">
        <div className="max-w-6xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button
                onClick={() => window.location.href = '/'}
                className="text-gray-700 hover:text-gray-600 transition-colors"
              >
                ← Back to Home
              </button>
              <h1 className="text-2xl font-rounded text-gray-800">
                🎙️ Voice Diagnostics
              </h1>
            </div>
            <div className="text-sm text-gray-600">
              Mira's Bridge Health Check
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 py-8">
        {/* System Status Overview */}
        <div className="bg-alabaster/95 rounded-2xl shadow-xl p-6 mb-8">
          <h2 className="text-xl font-semibold mb-6 flex items-center text-gray-800">
            <Shield className="w-6 h-6 mr-3" />
            System Health Status
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-gradient-to-br from-emerald/20 to-forest/20 rounded-xl p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="font-medium text-gray-800">Microphone Access</span>
                {getStatusIcon(permissionStatus === 'granted')}
              </div>
              <p className="text-sm text-gray-700 capitalize">{permissionStatus}</p>
              {permissionStatus !== 'granted' && (
                <button
                  onClick={requestMicrophonePermission}
                  className="mt-2 px-4 py-2 bg-gradient-to-r from-emerald to-forest text-white rounded-full text-sm hover:shadow-lg transition-all"
                >
                  Request Permission
                </button>
              )}
            </div>

            <div className="bg-gradient-to-br from-navy/20 to-oxford/20 rounded-xl p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="font-medium text-gray-800">Voice Recognition</span>
                {getStatusIcon(voiceSupported)}
              </div>
              <p className="text-sm text-gray-700">
                {browserInfo.name} {voiceSupported ? 'Supported' : 'Not Supported'}
              </p>
            </div>

            <div className="bg-gradient-to-br from-burgundy/20 to-wine/20 rounded-xl p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="font-medium text-gray-800">Audio Devices</span>
                {getStatusIcon(audioDevices.length > 0)}
              </div>
              <p className="text-sm text-gray-700">
                {audioDevices.length} device(s) found
              </p>
            </div>
          </div>
        </div>

        {/* Voice Testing Panel */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
          {/* Voice Input Test */}
          <div className="bg-alabaster/95 rounded-2xl shadow-xl p-6">
            <h2 className="text-xl font-semibold mb-6 flex items-center text-gray-800">
              <Mic className="w-6 h-6 mr-3" />
              Voice Input Test
            </h2>

            {/* Device Selection */}
            {audioDevices.length > 0 && (
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-800 mb-2">
                  Select Microphone
                </label>
                <select
                  value={selectedDevice}
                  onChange={(e) => setSelectedDevice(e.target.value)}
                  className="w-full px-4 py-2 border border-bronze/40 rounded-lg focus:ring-2 focus:ring-emerald/50"
                >
                  <option value="default">Default Microphone</option>
                  {audioDevices.map(device => (
                    <option key={device.deviceId} value={device.deviceId}>
                      {device.label || `Microphone ${device.deviceId.substr(0, 8)}`}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Volume Meter */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-800 mb-2">
                Microphone Volume
              </label>
              <div className="w-full bg-gray-200 rounded-full h-6">
                <div
                  className="bg-gradient-to-r from-emerald to-forest h-6 rounded-full transition-all duration-100"
                  style={{ width: `${volumeLevel}%` }}
                />
              </div>
              <div className="flex justify-between text-xs text-gray-600 mt-1">
                <span>Quiet</span>
                <span>{volumeLevel}%</span>
                <span>Loud</span>
              </div>
            </div>

            {/* Control Buttons */}
            <div className="space-y-4">
              <div className="flex justify-center">
                <button
                  onClick={isRecording ? stopVoiceTest : startVoiceTest}
                  disabled={!voiceSupported || permissionStatus !== 'granted'}
                  className={`w-20 h-20 rounded-full transition-all transform hover:scale-105 flex items-center justify-center ${
                    isRecording
                      ? 'bg-red-500 hover:bg-red-600 animate-pulse'
                      : 'bg-gradient-to-br from-emerald to-forest hover:shadow-lg'
                  } disabled:opacity-50 disabled:cursor-not-allowed`}
                >
                  {isRecording ? (
                    <MicOff className="w-8 h-8 text-white" />
                  ) : (
                    <Mic className="w-8 h-8 text-white" />
                  )}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <button
                  onClick={testMicrophoneVolume}
                  disabled={permissionStatus !== 'granted'}
                  className="px-4 py-2 bg-gradient-to-r from-navy to-oxford text-white rounded-full hover:shadow-lg transition-all disabled:opacity-50"
                >
                  <Headphones className="w-4 h-4 inline mr-2" />
                  Test Volume
                </button>

                <button
                  onClick={testTextToSpeech}
                  className="px-4 py-2 bg-gradient-to-r from-burgundy to-wine text-white rounded-full hover:shadow-lg transition-all"
                >
                  <Volume2 className="w-4 h-4 inline mr-2" />
                  Test Speech
                </button>
              </div>
            </div>

            {/* Transcript Display */}
            {transcript && (
              <div className="mt-6 p-4 bg-gradient-to-br from-emerald/10 to-forest/10 rounded-lg">
                <h3 className="font-medium text-gray-800 mb-2">What you said:</h3>
                <p className="text-gray-700 italic">"{transcript}"</p>
              </div>
            )}
          </div>

          {/* System Tests */}
          <div className="bg-alabaster/95 rounded-2xl shadow-xl p-6">
            <h2 className="text-xl font-semibold mb-6 flex items-center text-gray-800">
              <Settings className="w-6 h-6 mr-3" />
              System Tests
            </h2>

            <div className="space-y-4">
              <button
                onClick={testBackendSpeech}
                disabled={isProcessing}
                className="w-full px-6 py-3 bg-gradient-to-r from-emerald to-forest text-white rounded-full hover:shadow-lg transition-all disabled:opacity-50 flex items-center justify-center"
              >
                {isProcessing ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
                    Testing...
                  </>
                ) : (
                  <>
                    <Phone className="w-4 h-4 mr-2" />
                    Test Backend API
                  </>
                )}
              </button>

              <button
                onClick={checkMicrophonePermission}
                className="w-full px-6 py-3 bg-gradient-to-r from-navy to-oxford text-white rounded-full hover:shadow-lg transition-all"
              >
                <Shield className="w-4 h-4 mr-2 inline" />
                Check Permissions
              </button>

              <button
                onClick={getAudioDevices}
                className="w-full px-6 py-3 bg-gradient-to-r from-burgundy to-wine text-white rounded-full hover:shadow-lg transition-all"
              >
                <Headphones className="w-4 h-4 mr-2 inline" />
                Scan Devices
              </button>

              <button
                onClick={clearResults}
                className="w-full px-6 py-3 bg-gradient-to-r from-gold to-brass text-gray-800 rounded-full hover:shadow-lg transition-all"
              >
                Clear Results
              </button>
            </div>
          </div>
        </div>

        {/* Test Results */}
        <div className="bg-alabaster/95 rounded-2xl shadow-xl p-6">
          <h2 className="text-xl font-semibold mb-6 flex items-center text-gray-800">
            <Heart className="w-6 h-6 mr-3" />
            Diagnostic Results
          </h2>

          <div className="max-h-96 overflow-y-auto space-y-3">
            {testResults.length === 0 ? (
              <div className="text-center py-8 text-gray-600">
                <Heart className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <p>No test results yet. Run some tests to see how your voice system is working!</p>
              </div>
            ) : (
              testResults.map((result) => (
                <div key={result.id} className="flex items-start space-x-3 p-3 bg-gradient-to-r from-linen/50 to-alabaster/50 rounded-lg">
                  {getResultIcon(result.type)}
                  <div className="flex-1">
                    <p className="text-sm text-gray-800">{result.message}</p>
                    <p className="text-xs text-gray-600">{result.timestamp}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Usage Instructions */}
        <div className="bg-gradient-to-br from-emerald/20 to-navy/20 rounded-2xl p-6 mt-8">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">📚 How to Use Voice Diagnostics</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm text-gray-700">
            <div>
              <h4 className="font-medium mb-2">🎤 Voice Input Testing:</h4>
              <ul className="space-y-1">
                <li>• Grant microphone permission first</li>
                <li>• Click the microphone button to start</li>
                <li>• Say "Hello Mira Bridge" clearly</li>
                <li>• Check if your words appear correctly</li>
              </ul>
            </div>
            <div>
              <h4 className="font-medium mb-2">🔊 Audio Testing:</h4>
              <ul className="space-y-1">
                <li>• Test volume to check microphone sensitivity</li>
                <li>• Test speech to hear AI voice responses</li>
                <li>• Check different microphones if available</li>
                <li>• Ensure good audio quality</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}