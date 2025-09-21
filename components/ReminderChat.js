// Main component that handles reminder conversation flow and integration
// This component manages the chat interaction for setting reminders

import React, { useState, useEffect, useRef } from 'react';
import getReminderManager from '../lib/reminderUtils';
import ReminderModal from './ReminderModal';

const ReminderChat = ({ onMessageSend, messages = [], isListening = false }) => {
  // State for managing reminder flow
  const [reminderFlow, setReminderFlow] = useState({
    active: false,
    step: 'idle', // idle, asking-what, asking-when, completed
    reminderText: '',
    reminderTime: ''
  });

  const [activeReminders, setActiveReminders] = useState([]);
  const [showReminderModal, setShowReminderModal] = useState(null);
  const [userInput, setUserInput] = useState('');
  const inputRef = useRef(null);

  // Process user messages for reminder triggers
  const processUserMessage = (message) => {
    const lowerMessage = message.toLowerCase();

    // Check if user wants to set a reminder
    if (lowerMessage.includes('set a reminder') ||
        lowerMessage.includes('remind me') ||
        lowerMessage.includes('set reminder')) {

      setReminderFlow({
        active: true,
        step: 'asking-what',
        reminderText: '',
        reminderTime: ''
      });

      // Send AI response
      onMessageSend({
        type: 'ai',
        text: 'Sure! What should I remind you about?',
        timestamp: new Date()
      });

      return true;
    }

    // Handle reminder flow steps
    if (reminderFlow.active) {
      handleReminderFlowInput(message);
      return true;
    }

    return false;
  };

  // Handle input during reminder flow
  const handleReminderFlowInput = (message) => {
    if (reminderFlow.step === 'asking-what') {
      // User provided reminder text
      setReminderFlow(prev => ({
        ...prev,
        step: 'asking-when',
        reminderText: message
      }));

      onMessageSend({
        type: 'ai',
        text: 'When should I remind you? (You can say things like "in 30 minutes" or "at 3:30 PM")',
        timestamp: new Date()
      });

    } else if (reminderFlow.step === 'asking-when') {
      // User provided time
      const reminderManager = getReminderManager();
      const reminder = reminderManager.scheduleReminder(
        reminderFlow.reminderText,
        message,
        (triggeredReminder) => {
          // Fallback when notifications are blocked
          setShowReminderModal(triggeredReminder);
        }
      );

      // Update active reminders list
      setActiveReminders(prev => [...prev, reminder]);

      // Format confirmation message
      const formattedTime = reminderManager.formatTime(reminder.scheduledTime);
      onMessageSend({
        type: 'ai',
        text: `✅ Perfect! I'll remind you to "${reminderFlow.reminderText}" at ${formattedTime}`,
        timestamp: new Date()
      });

      // Reset flow
      setReminderFlow({
        active: false,
        step: 'idle',
        reminderText: '',
        reminderTime: ''
      });
    }
  };

  // Handle form submission
  const handleSubmit = (e) => {
    e.preventDefault();
    if (!userInput.trim()) return;

    // Add user message
    const userMessage = {
      type: 'user',
      text: userInput,
      timestamp: new Date()
    };
    onMessageSend(userMessage);

    // Process for reminders
    const isReminderRelated = processUserMessage(userInput);

    // Clear input
    setUserInput('');

    // If not reminder-related, pass to parent handler
    if (!isReminderRelated && onMessageSend) {
      // Parent component can handle non-reminder messages
    }
  };

  // Display active reminders
  const ActiveRemindersList = () => {
    const active = getReminderManager().getActiveReminders();

    if (active.length === 0) return null;

    return (
      <div className="active-reminders">
        <h3>⏰ Active Reminders</h3>
        <ul>
          {active.map(reminder => (
            <li key={reminder.id}>
              <span className="reminder-text-preview">{reminder.text}</span>
              <span className="reminder-time-preview">
                {getReminderManager().formatTime(reminder.scheduledTime)}
              </span>
              <button
                onClick={() => {
                  getReminderManager().cancelReminder(reminder.id);
                  setActiveReminders(prev => prev.filter(r => r.id !== reminder.id));
                }}
                className="cancel-btn"
              >
                Cancel
              </button>
            </li>
          ))}
        </ul>
      </div>
    );
  };

  return (
    <div className="reminder-chat-container">
      {/* Show reminder modal if triggered */}
      {showReminderModal && (
        <ReminderModal
          reminder={showReminderModal}
          onDismiss={() => setShowReminderModal(null)}
        />
      )}

      {/* Active reminders list */}
      <ActiveRemindersList />

      {/* Chat messages display */}
      <div className="messages-container">
        {messages.map((msg, index) => (
          <div key={index} className={`message ${msg.type}`}>
            <span className="message-text">{msg.text}</span>
            <span className="message-time">
              {new Date(msg.timestamp).toLocaleTimeString()}
            </span>
          </div>
        ))}
      </div>

      {/* Input form */}
      <form onSubmit={handleSubmit} className="reminder-input-form">
        <input
          ref={inputRef}
          type="text"
          value={userInput}
          onChange={(e) => setUserInput(e.target.value)}
          placeholder={
            reminderFlow.step === 'asking-what'
              ? "Type what to remind you about..."
              : reminderFlow.step === 'asking-when'
              ? "Type when (e.g., 'in 30 minutes' or 'at 2 PM')..."
              : "Type your message or say 'Set a reminder'"
          }
          className="reminder-input"
        />
        <button type="submit" className="send-button">
          Send
        </button>
      </form>

      <style jsx>{`
        .reminder-chat-container {
          display: flex;
          flex-direction: column;
          height: 100%;
          padding: 20px;
        }

        .active-reminders {
          background: #f9f9f9;
          border-radius: 15px;
          padding: 15px;
          margin-bottom: 20px;
        }

        .active-reminders h3 {
          margin: 0 0 10px 0;
          font-size: 20px;
          color: #333;
        }

        .active-reminders ul {
          list-style: none;
          padding: 0;
          margin: 0;
        }

        .active-reminders li {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 10px;
          background: white;
          border-radius: 10px;
          margin-bottom: 8px;
        }

        .reminder-text-preview {
          font-size: 18px;
          flex: 1;
          color: #333;
        }

        .reminder-time-preview {
          font-size: 16px;
          color: #666;
          margin: 0 15px;
        }

        .cancel-btn {
          background: #ff6b6b;
          color: white;
          border: none;
          border-radius: 20px;
          padding: 5px 15px;
          font-size: 14px;
          cursor: pointer;
          transition: background 0.3s;
        }

        .cancel-btn:hover {
          background: #ff5252;
        }

        .messages-container {
          flex: 1;
          overflow-y: auto;
          padding: 20px 0;
          display: flex;
          flex-direction: column;
          gap: 15px;
        }

        .message {
          padding: 15px 20px;
          border-radius: 20px;
          max-width: 70%;
          word-wrap: break-word;
          display: flex;
          flex-direction: column;
          gap: 5px;
        }

        .message.user {
          background: #007bff;
          color: white;
          align-self: flex-end;
        }

        .message.ai {
          background: #f1f3f5;
          color: #333;
          align-self: flex-start;
        }

        .message-text {
          font-size: 20px;
          line-height: 1.4;
        }

        .message-time {
          font-size: 12px;
          opacity: 0.7;
        }

        .reminder-input-form {
          display: flex;
          gap: 10px;
          margin-top: 20px;
        }

        .reminder-input {
          flex: 1;
          font-size: 20px;
          padding: 15px 20px;
          border: 2px solid #ddd;
          border-radius: 30px;
          outline: none;
          transition: border-color 0.3s;
        }

        .reminder-input:focus {
          border-color: #007bff;
        }

        .send-button {
          background: #007bff;
          color: white;
          border: none;
          border-radius: 30px;
          padding: 15px 35px;
          font-size: 20px;
          font-weight: 600;
          cursor: pointer;
          transition: background 0.3s;
        }

        .send-button:hover {
          background: #0056b3;
        }

        @media (max-width: 640px) {
          .reminder-chat-container {
            padding: 10px;
          }

          .message-text {
            font-size: 18px;
          }

          .reminder-input {
            font-size: 18px;
            padding: 12px 16px;
          }

          .send-button {
            padding: 12px 25px;
            font-size: 18px;
          }
        }
      `}</style>
    </div>
  );
};

export default ReminderChat;