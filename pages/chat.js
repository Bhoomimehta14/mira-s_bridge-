// Main chat page that integrates the reminder feature and voice chat
// This page combines the AI assistant with reminder and voice capabilities

import React, { useState, useEffect } from 'react';
import VoiceChatWithSpeech from '../components/VoiceChatWithSpeech';
import getReminderManager from '../lib/reminderUtils';

export default function ChatPage() {
  const [userId, setUserId] = useState('user123');

  // Initialize on page load
  useEffect(() => {
    // Get user ID from localStorage if available
    const storedUserId = localStorage.getItem('elderlyUserId');
    if (storedUserId) {
      setUserId(storedUserId);
    } else {
      // Generate a unique ID for new users
      const newUserId = `user_${Date.now()}`;
      localStorage.setItem('elderlyUserId', newUserId);
      setUserId(newUserId);
    }

    // Request notification permission on page load
    getReminderManager().requestNotificationPermission();
  }, []);

  return (
    <div className="chat-page">
      {/* Header */}
      <header className="chat-header">
        <button
          className="back-button"
          onClick={() => window.location.href = '/'}
        >
          ← Back
        </button>
        <h1>Grandma's AI Assistant</h1>
        <div className="header-info">
          <span className="user-id">ID: {userId}</span>
        </div>
      </header>

      {/* Voice Chat Container */}
      <div className="chat-container">
        <VoiceChatWithSpeech userId={userId} />
      </div>

      <style jsx>{`
        .chat-page {
          height: 100vh;
          display: flex;
          flex-direction: column;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        }

        .chat-header {
          background: white;
          padding: 20px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
        }

        .chat-header h1 {
          font-size: 24px;
          font-weight: 600;
          color: #333;
          margin: 0;
        }

        .back-button {
          background: #f0f0f0;
          border: none;
          padding: 10px 20px;
          border-radius: 25px;
          font-size: 18px;
          cursor: pointer;
          transition: background 0.3s;
        }

        .back-button:hover {
          background: #e0e0e0;
        }

        .header-info {
          display: flex;
          align-items: center;
          gap: 10px;
        }

        .user-id {
          background: #f0f0f0;
          padding: 5px 10px;
          border-radius: 15px;
          font-size: 14px;
          color: #666;
        }

        @keyframes pulse {
          0% { transform: scale(1); }
          50% { transform: scale(1.05); }
          100% { transform: scale(1); }
        }

        .chat-container {
          flex: 1;
          background: white;
          margin: 20px;
          border-radius: 20px;
          overflow: hidden;
          box-shadow: 0 10px 40px rgba(0, 0, 0, 0.1);
        }

        @media (max-width: 640px) {
          .chat-header {
            padding: 15px;
          }

          .chat-header h1 {
            font-size: 20px;
          }

          .chat-container {
            margin: 10px;
            border-radius: 15px;
          }

          .back-button,
          .voice-button {
            padding: 10px 16px;
            font-size: 16px;
          }
        }
      `}</style>
    </div>
  );
}