// Voice Chat Component with integrated text and voice capabilities
// Combines reminder system with voice-to-voice AI conversation

import React, { useState, useEffect, useRef } from 'react';
import getReminderManager from '../lib/reminderUtils';
import ReminderModal from './ReminderModal';

const VoiceChat = ({ userId = 'user123' }) => {
  // State management
  const [messages, setMessages] = useState([]);
  const [userInput, setUserInput] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [audioBlob, setAudioBlob] = useState(null);
  const [showReminderModal, setShowReminderModal] = useState(null);
  const [activeReminders, setActiveReminders] = useState([]);
  const [voiceEnabled, setVoiceEnabled] = useState(true);

  // Refs
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const messagesEndRef = useRef(null);
  const audioPlayerRef = useRef(null);

  // Reminder flow state
  const [reminderFlow, setReminderFlow] = useState({
    active: false,
    step: 'idle',
    reminderText: '',
    reminderTime: ''
  });

  // Initialize welcome message
  useEffect(() => {
    setMessages([{
      type: 'ai',
      text: 'Hello! I\'m here to help you. You can type or use voice to chat with me. Say "Set a reminder" to schedule reminders.',
      timestamp: new Date(),
      hasAudio: false
    }]);

    // Request microphone permission
    navigator.mediaDevices.getUserMedia({ audio: true })
      .then(() => console.log('Microphone permission granted'))
      .catch(err => {
        console.error('Microphone permission denied:', err);
        setVoiceEnabled(false);
      });

    // Request notification permission
    getReminderManager().requestNotificationPermission();
  }, []);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Start voice recording
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: 'audio/webm'
      });

      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        setAudioBlob(audioBlob);

        // Stop all tracks
        stream.getTracks().forEach(track => track.stop());

        // Process the audio
        await processVoiceMessage(audioBlob);
      };

      mediaRecorderRef.current = mediaRecorder;
      mediaRecorder.start();
      setIsRecording(true);

    } catch (error) {
      console.error('Error starting recording:', error);
      alert('Could not access microphone. Please check permissions.');
    }
  };

  // Stop voice recording
  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  // Process voice message through backend
  const processVoiceMessage = async (audioBlob) => {
    setIsProcessing(true);

    try {
      // Create form data
      const formData = new FormData();
      formData.append('audio', audioBlob, 'voice-message.webm');
      formData.append('userId', userId);

      // Send to Assembly AI transcription endpoint
      const response = await fetch(`http://localhost:5000/api/assembly/transcribe`, {
        method: 'POST',
        body: formData
      });

      if (response.ok) {
        const data = await response.json();

        // Add user message
        if (data.transcript) {
          addMessage('user', data.transcript, null);

          // Check for reminders
          processMessageForReminders(data.transcript);
        }

        // Add AI response
        if (data.aiResponse) {
          addMessage('ai', data.aiResponse, null);

          // If there's text-to-speech, play it
          // For now, using browser's speech synthesis as fallback
          if ('speechSynthesis' in window) {
            const utterance = new SpeechSynthesisUtterance(data.aiResponse);
            utterance.rate = 0.9;
            utterance.pitch = 1.0;
            utterance.volume = 1.0;
            speechSynthesis.speak(utterance);
          }
        }

        // Check for alerts
        if (data.alerts && data.alerts.length > 0) {
          console.log('Emergency alerts detected:', data.alerts);
          // Handle emergency alerts here
        }

      } else {
        // Handle error response
        const errorData = await response.json();
        console.error('Voice processing error:', errorData);

        // Add fallback message
        addMessage('ai', errorData.fallbackText || 'I had trouble understanding. Could you please try again?', null);
      }

    } catch (error) {
      console.error('Error processing voice:', error);
      addMessage('ai', 'I\'m having connection issues. Please try typing your message instead.', null);
    } finally {
      setIsProcessing(false);
    }
  };

  // Play audio response
  const playAudioResponse = (audioBlob) => {
    if (audioBlob && audioBlob.size > 0) {
      const audioUrl = URL.createObjectURL(audioBlob);

      if (audioPlayerRef.current) {
        audioPlayerRef.current.src = audioUrl;
        audioPlayerRef.current.play().catch(err => {
          console.error('Error playing audio:', err);
        });
      }
    }
  };

  // Add message to chat
  const addMessage = (type, text, audioBlob = null) => {
    const newMessage = {
      type,
      text,
      timestamp: new Date(),
      hasAudio: audioBlob !== null,
      audioUrl: audioBlob ? URL.createObjectURL(audioBlob) : null
    };

    setMessages(prev => [...prev, newMessage]);
  };

  // Process text messages for reminders
  const processMessageForReminders = (message) => {
    const lowerMessage = message.toLowerCase();

    // Check for reminder triggers
    if (lowerMessage.includes('set a reminder') ||
        lowerMessage.includes('remind me') ||
        lowerMessage.includes('set reminder')) {

      setReminderFlow({
        active: true,
        step: 'asking-what',
        reminderText: '',
        reminderTime: ''
      });

      addMessage('ai', 'Sure! What should I remind you about?', null);
      return true;
    }

    // Handle reminder flow
    if (reminderFlow.active) {
      handleReminderFlowInput(message);
      return true;
    }

    return false;
  };

  // Handle reminder flow input
  const handleReminderFlowInput = (message) => {
    if (reminderFlow.step === 'asking-what') {
      setReminderFlow(prev => ({
        ...prev,
        step: 'asking-when',
        reminderText: message
      }));

      addMessage('ai', 'When should I remind you? (You can say things like "in 30 minutes" or "at 3:30 PM")', null);

    } else if (reminderFlow.step === 'asking-when') {
      const reminderManager = getReminderManager();
      const reminder = reminderManager.scheduleReminder(
        reminderFlow.reminderText,
        message,
        (triggeredReminder) => {
          setShowReminderModal(triggeredReminder);
        }
      );

      setActiveReminders(prev => [...prev, reminder]);

      const formattedTime = reminderManager.formatTime(reminder.scheduledTime);
      addMessage('ai', `✅ Perfect! I'll remind you to "${reminderFlow.reminderText}" at ${formattedTime}`, null);

      setReminderFlow({
        active: false,
        step: 'idle',
        reminderText: '',
        reminderTime: ''
      });
    }
  };

  // Handle text form submission
  const handleTextSubmit = async (e) => {
    e.preventDefault();
    if (!userInput.trim()) return;

    const message = userInput;
    setUserInput('');

    // Add user message
    addMessage('user', message, null);

    // Check for reminders first
    const isReminder = processMessageForReminders(message);

    // If not a reminder, send to AI
    if (!isReminder) {
      setIsProcessing(true);

      try {
        // Send text to backend for AI response
        const response = await fetch(`http://localhost:5000/api/text-to-speech/${userId}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            text: message,
            voice: 'default'
          })
        });

        if (response.ok) {
          const audioBlob = await response.blob();

          // For now, use simple response
          const aiResponse = "I understand. How can I help you with that?";
          addMessage('ai', aiResponse, audioBlob);

          playAudioResponse(audioBlob);
        }

      } catch (error) {
        console.error('Error getting AI response:', error);
        addMessage('ai', 'I\'m having trouble connecting. Please try again.', null);
      } finally {
        setIsProcessing(false);
      }
    }
  };

  // Toggle voice recording
  const toggleRecording = () => {
    if (isRecording) {
      stopRecording();
    } else {
      startRecording();
    }
  };

  return (
    <div className="voice-chat-container">
      {/* Hidden audio player for responses */}
      <audio ref={audioPlayerRef} style={{ display: 'none' }} />

      {/* Reminder modal */}
      {showReminderModal && (
        <ReminderModal
          reminder={showReminderModal}
          onDismiss={() => setShowReminderModal(null)}
        />
      )}

      {/* Header */}
      <div className="chat-header">
        <h2>🤖 AI Assistant</h2>
        <div className="header-controls">
          <span className="status">
            {isProcessing ? '⏳ Processing...' : isRecording ? '🔴 Recording...' : '✅ Ready'}
          </span>
        </div>
      </div>

      {/* Active reminders */}
      {activeReminders.length > 0 && (
        <div className="active-reminders">
          <h3>⏰ Active Reminders</h3>
          {activeReminders.map(reminder => (
            <div key={reminder.id} className="reminder-item">
              <span>{reminder.text}</span>
              <span className="time">{getReminderManager().formatTime(reminder.scheduledTime)}</span>
              <button onClick={() => {
                getReminderManager().cancelReminder(reminder.id);
                setActiveReminders(prev => prev.filter(r => r.id !== reminder.id));
              }}>Cancel</button>
            </div>
          ))}
        </div>
      )}

      {/* Messages */}
      <div className="messages-container">
        {messages.map((msg, index) => (
          <div key={index} className={`message ${msg.type}`}>
            <div className="message-content">
              <p className="message-text">{msg.text}</p>
              {msg.hasAudio && msg.audioUrl && (
                <button
                  className="replay-btn"
                  onClick={() => {
                    const audio = new Audio(msg.audioUrl);
                    audio.play();
                  }}
                >
                  🔊 Replay
                </button>
              )}
              <span className="message-time">
                {new Date(msg.timestamp).toLocaleTimeString()}
              </span>
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Input controls */}
      <div className="input-container">
        <form onSubmit={handleTextSubmit} className="text-input-form">
          <input
            type="text"
            value={userInput}
            onChange={(e) => setUserInput(e.target.value)}
            placeholder={
              reminderFlow.step === 'asking-what'
                ? "What to remind you about..."
                : reminderFlow.step === 'asking-when'
                ? "When to remind you..."
                : "Type a message or 'Set a reminder'..."
            }
            disabled={isProcessing || isRecording}
            className="text-input"
          />
          <button
            type="submit"
            disabled={isProcessing || isRecording || !userInput.trim()}
            className="send-btn"
          >
            Send
          </button>
        </form>

        {/* Voice button */}
        {voiceEnabled && (
          <button
            onClick={toggleRecording}
            disabled={isProcessing}
            className={`voice-btn ${isRecording ? 'recording' : ''}`}
          >
            {isRecording ? '⏹️ Stop' : '🎤 Voice'}
          </button>
        )}
      </div>

      <style jsx>{`
        .voice-chat-container {
          display: flex;
          flex-direction: column;
          height: 100vh;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        }

        .chat-header {
          background: white;
          padding: 20px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          box-shadow: 0 2px 10px rgba(0,0,0,0.1);
        }

        .chat-header h2 {
          margin: 0;
          font-size: 28px;
          color: #333;
        }

        .status {
          font-size: 16px;
          padding: 8px 16px;
          background: #f0f0f0;
          border-radius: 20px;
        }

        .active-reminders {
          background: #fff9e6;
          padding: 15px 20px;
          border-bottom: 1px solid #e0e0e0;
        }

        .active-reminders h3 {
          margin: 0 0 10px 0;
          font-size: 18px;
        }

        .reminder-item {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 8px 0;
        }

        .reminder-item .time {
          color: #666;
          font-size: 14px;
        }

        .reminder-item button {
          background: #ff6b6b;
          color: white;
          border: none;
          padding: 4px 12px;
          border-radius: 15px;
          cursor: pointer;
          font-size: 12px;
        }

        .messages-container {
          flex: 1;
          background: white;
          overflow-y: auto;
          padding: 20px;
        }

        .message {
          margin-bottom: 20px;
          display: flex;
        }

        .message.user {
          justify-content: flex-end;
        }

        .message.ai {
          justify-content: flex-start;
        }

        .message-content {
          max-width: 70%;
          padding: 15px 20px;
          border-radius: 20px;
          position: relative;
        }

        .message.user .message-content {
          background: #007bff;
          color: white;
        }

        .message.ai .message-content {
          background: #f1f3f5;
          color: #333;
        }

        .message-text {
          margin: 0;
          font-size: 18px;
          line-height: 1.4;
        }

        .replay-btn {
          background: rgba(0,0,0,0.1);
          border: none;
          padding: 5px 10px;
          border-radius: 10px;
          margin-top: 8px;
          cursor: pointer;
          font-size: 14px;
        }

        .message.user .replay-btn {
          background: rgba(255,255,255,0.2);
          color: white;
        }

        .message-time {
          display: block;
          font-size: 12px;
          opacity: 0.7;
          margin-top: 5px;
        }

        .input-container {
          background: white;
          padding: 20px;
          border-top: 1px solid #e0e0e0;
          display: flex;
          gap: 10px;
        }

        .text-input-form {
          flex: 1;
          display: flex;
          gap: 10px;
        }

        .text-input {
          flex: 1;
          padding: 15px 20px;
          font-size: 18px;
          border: 2px solid #ddd;
          border-radius: 30px;
          outline: none;
        }

        .text-input:focus {
          border-color: #007bff;
        }

        .send-btn {
          background: #007bff;
          color: white;
          border: none;
          padding: 15px 30px;
          border-radius: 30px;
          font-size: 18px;
          font-weight: 600;
          cursor: pointer;
        }

        .send-btn:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .voice-btn {
          background: #28a745;
          color: white;
          border: none;
          padding: 15px 25px;
          border-radius: 30px;
          font-size: 18px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.3s;
        }

        .voice-btn.recording {
          background: #dc3545;
          animation: pulse 1.5s infinite;
        }

        .voice-btn:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        @keyframes pulse {
          0% { transform: scale(1); }
          50% { transform: scale(1.05); }
          100% { transform: scale(1); }
        }

        @media (max-width: 640px) {
          .message-text {
            font-size: 16px;
          }

          .text-input {
            font-size: 16px;
            padding: 12px 16px;
          }

          .send-btn, .voice-btn {
            padding: 12px 20px;
            font-size: 16px;
          }
        }
      `}</style>
    </div>
  );
};

export default VoiceChat;