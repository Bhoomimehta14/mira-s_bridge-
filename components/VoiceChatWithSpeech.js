/**
 * Enhanced Voice Chat Component with Browser Speech Recognition
 * Integrates browser-based speech-to-text with the existing chat interface
 */

import React, { useState, useRef, useEffect } from 'react';
import { Mic, MicOff, Send, Volume2, Loader, AlertCircle } from 'lucide-react';

export default function VoiceChatWithSpeech({ userId = 'user123' }) {
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [speechRecognition, setSpeechRecognition] = useState(null);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [useBrowserSpeech, setUseBrowserSpeech] = useState(true);

  const messagesEndRef = useRef(null);
  const recognitionRef = useRef(null);

  // Initialize speech recognition
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

      if (SpeechRecognition) {
        const recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.lang = 'en-US';

        recognition.onstart = () => {
          setIsListening(true);
          setInterimTranscript('');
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

          if (interim) {
            setInterimTranscript(interim);
            setInputMessage(interim);
          }

          if (final) {
            setInputMessage(final);
            setInterimTranscript('');
          }
        };

        recognition.onerror = (event) => {
          console.error('Speech recognition error:', event.error);
          setIsListening(false);

          if (event.error === 'not-allowed') {
            alert('Please allow microphone access to use voice input');
          }
        };

        recognition.onend = () => {
          setIsListening(false);
          setInterimTranscript('');
        };

        recognitionRef.current = recognition;
        setVoiceSupported(true);
        setSpeechRecognition(recognition);
      }
    }
  }, []);

  // Scroll to bottom when messages update
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Toggle voice recording
  const toggleVoiceRecording = () => {
    if (!voiceSupported || !recognitionRef.current) {
      alert('Voice recognition is not supported in your browser. Please use Chrome, Edge, or Safari.');
      return;
    }

    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      try {
        recognitionRef.current.start();
      } catch (error) {
        console.error('Failed to start recognition:', error);
        // Try to restart if already started
        recognitionRef.current.stop();
        setTimeout(() => {
          recognitionRef.current.start();
        }, 100);
      }
    }
  };

  // Send message to Gemini AI
  const sendMessage = async (text) => {
    if (!text.trim()) return;

    const userMessage = {
      id: Date.now(),
      text: text,
      sender: 'user',
      timestamp: new Date().toLocaleTimeString()
    };

    setMessages(prev => [...prev, userMessage]);
    setInputMessage('');
    setIsLoading(true);

    try {
      const response = await fetch('/api/gemini', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, userId })
      });

      const data = await response.json();

      const aiMessage = {
        id: Date.now() + 1,
        text: data.response || 'I understand. How can I help you?',
        sender: 'ai',
        timestamp: new Date().toLocaleTimeString()
      };

      setMessages(prev => [...prev, aiMessage]);

      // Speak the response using browser TTS
      if (useBrowserSpeech && 'speechSynthesis' in window) {
        const utterance = new SpeechSynthesisUtterance(aiMessage.text);
        utterance.rate = 0.9;
        utterance.pitch = 1.0;
        utterance.volume = 1.0;

        // Try to select a female voice
        const voices = window.speechSynthesis.getVoices();
        const femaleVoice = voices.find(voice =>
          voice.name.toLowerCase().includes('female') ||
          voice.name.toLowerCase().includes('samantha') ||
          voice.name.toLowerCase().includes('victoria')
        );

        if (femaleVoice) {
          utterance.voice = femaleVoice;
        }

        window.speechSynthesis.speak(utterance);
      }

    } catch (error) {
      console.error('Error sending message:', error);

      const errorMessage = {
        id: Date.now() + 1,
        text: 'Sorry, I had trouble understanding that. Could you please try again?',
        sender: 'ai',
        timestamp: new Date().toLocaleTimeString()
      };

      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  // Handle form submission
  const handleSubmit = (e) => {
    e.preventDefault();
    if (inputMessage.trim()) {
      sendMessage(inputMessage);
    }
  };

  // Handle enter key
  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  return (
    <div className="voice-chat-container">
      {/* Header */}
      <div className="chat-header">
        <h2>AI Voice Assistant</h2>
        <div className="header-controls">
          <label className="speech-toggle">
            <input
              type="checkbox"
              checked={useBrowserSpeech}
              onChange={(e) => setUseBrowserSpeech(e.target.checked)}
            />
            <span>Voice Response</span>
          </label>
          {voiceSupported && (
            <span className="voice-status">
              {isListening ? '🎤 Listening...' : '🎤 Ready'}
            </span>
          )}
        </div>
      </div>

      {/* Messages Area */}
      <div className="messages-container">
        {messages.length === 0 ? (
          <div className="welcome-message">
            <h3>👋 Hello! I'm your AI assistant</h3>
            <p>You can type or use voice to talk to me</p>
            <p className="hint">Try saying: "Set a reminder for my medication"</p>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`message ${msg.sender === 'user' ? 'user-message' : 'ai-message'}`}
            >
              <div className="message-content">
                <span className="message-text">{msg.text}</span>
                <span className="message-time">{msg.timestamp}</span>
              </div>
            </div>
          ))
        )}
        {isLoading && (
          <div className="message ai-message">
            <div className="message-content">
              <Loader className="spinner" />
              <span>Thinking...</span>
            </div>
          </div>
        )}
        {interimTranscript && (
          <div className="message user-message interim">
            <div className="message-content">
              <span className="message-text">{interimTranscript}</span>
              <span className="listening-indicator">Listening...</span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <form onSubmit={handleSubmit} className="input-container">
        <div className="input-wrapper">
          <input
            type="text"
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder={isListening ? "Listening..." : "Type or click mic to speak..."}
            className="message-input"
            disabled={isListening}
          />

          <div className="input-buttons">
            {voiceSupported && (
              <button
                type="button"
                onClick={toggleVoiceRecording}
                className={`voice-button ${isListening ? 'recording' : ''}`}
                title={isListening ? 'Stop recording' : 'Start voice input'}
              >
                {isListening ? <MicOff /> : <Mic />}
              </button>
            )}

            <button
              type="submit"
              className="send-button"
              disabled={!inputMessage.trim() || isLoading}
            >
              <Send />
            </button>
          </div>
        </div>
      </form>

      <style jsx>{`
        .voice-chat-container {
          height: 100%;
          display: flex;
          flex-direction: column;
          background: white;
        }

        .chat-header {
          padding: 20px;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .chat-header h2 {
          margin: 0;
          font-size: 24px;
        }

        .header-controls {
          display: flex;
          align-items: center;
          gap: 20px;
        }

        .speech-toggle {
          display: flex;
          align-items: center;
          gap: 8px;
          cursor: pointer;
        }

        .speech-toggle input {
          width: 18px;
          height: 18px;
        }

        .voice-status {
          background: rgba(255, 255, 255, 0.2);
          padding: 5px 15px;
          border-radius: 20px;
          font-size: 14px;
        }

        .messages-container {
          flex: 1;
          overflow-y: auto;
          padding: 20px;
          background: #f5f5f5;
        }

        .welcome-message {
          text-align: center;
          padding: 40px 20px;
          color: #666;
        }

        .welcome-message h3 {
          font-size: 28px;
          margin-bottom: 10px;
          color: #333;
        }

        .welcome-message p {
          font-size: 18px;
          margin: 5px 0;
        }

        .hint {
          color: #667eea;
          font-style: italic;
          margin-top: 20px;
        }

        .message {
          margin-bottom: 15px;
          display: flex;
        }

        .user-message {
          justify-content: flex-end;
        }

        .ai-message {
          justify-content: flex-start;
        }

        .message-content {
          max-width: 70%;
          padding: 12px 18px;
          border-radius: 18px;
          position: relative;
        }

        .user-message .message-content {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
        }

        .user-message.interim .message-content {
          background: linear-gradient(135deg, #667eea80 0%, #764ba280 100%);
        }

        .ai-message .message-content {
          background: white;
          color: #333;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
        }

        .message-text {
          display: block;
          font-size: 16px;
          line-height: 1.4;
        }

        .message-time {
          display: block;
          font-size: 12px;
          opacity: 0.7;
          margin-top: 4px;
        }

        .listening-indicator {
          display: inline-block;
          font-size: 12px;
          opacity: 0.8;
          margin-left: 8px;
          animation: pulse 1.5s infinite;
        }

        .spinner {
          animation: spin 1s linear infinite;
          width: 20px;
          height: 20px;
          margin-right: 8px;
        }

        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }

        @keyframes pulse {
          0%, 100% { opacity: 0.8; }
          50% { opacity: 0.4; }
        }

        .input-container {
          padding: 20px;
          background: white;
          border-top: 1px solid #e0e0e0;
        }

        .input-wrapper {
          display: flex;
          align-items: center;
          gap: 10px;
          background: #f5f5f5;
          border-radius: 30px;
          padding: 5px;
        }

        .message-input {
          flex: 1;
          padding: 12px 20px;
          border: none;
          background: transparent;
          font-size: 16px;
          outline: none;
        }

        .message-input:disabled {
          opacity: 0.6;
        }

        .input-buttons {
          display: flex;
          gap: 5px;
        }

        .voice-button,
        .send-button {
          width: 45px;
          height: 45px;
          border-radius: 50%;
          border: none;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: all 0.3s;
        }

        .voice-button {
          background: #667eea;
          color: white;
        }

        .voice-button:hover {
          background: #5a67d8;
          transform: scale(1.05);
        }

        .voice-button.recording {
          background: #ef4444;
          animation: pulse-record 1.5s infinite;
        }

        @keyframes pulse-record {
          0% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.7); }
          70% { box-shadow: 0 0 0 15px rgba(239, 68, 68, 0); }
          100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0); }
        }

        .send-button {
          background: #764ba2;
          color: white;
        }

        .send-button:hover:not(:disabled) {
          background: #6b4399;
          transform: scale(1.05);
        }

        .send-button:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        @media (max-width: 640px) {
          .chat-header h2 {
            font-size: 20px;
          }

          .message-content {
            max-width: 85%;
          }

          .message-text {
            font-size: 14px;
          }
        }
      `}</style>
    </div>
  );
}