// Fallback modal component for when browser notifications are not available
// Shows a large, elderly-friendly reminder popup

import React, { useState, useEffect } from 'react';

const ReminderModal = ({ reminder, onDismiss }) => {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    // Fade in effect
    setIsVisible(true);

    // Play a sound if available (optional)
    try {
      const audio = new Audio('/notification-sound.mp3');
      audio.volume = 0.5;
      audio.play().catch(e => console.log('Could not play sound:', e));
    } catch (error) {
      console.log('Audio not available');
    }
  }, []);

  const handleDismiss = () => {
    setIsVisible(false);
    setTimeout(() => {
      onDismiss();
    }, 300);
  };

  const formatDateTime = (date) => {
    const options = {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      month: 'short',
      day: 'numeric'
    };
    return new Date(date).toLocaleString('en-US', options);
  };

  return (
    <div
      className={`reminder-modal-overlay ${isVisible ? 'visible' : ''}`}
      onClick={handleDismiss}
    >
      <div
        className={`reminder-modal ${isVisible ? 'visible' : ''}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header with icon */}
        <div className="reminder-modal-header">
          <span className="reminder-icon">⏰</span>
          <h2>Reminder</h2>
        </div>

        {/* Main reminder text */}
        <div className="reminder-modal-body">
          <p className="reminder-text">{reminder.text}</p>
          <p className="reminder-time">
            Scheduled for: {formatDateTime(reminder.scheduledTime)}
          </p>
        </div>

        {/* Dismiss button */}
        <div className="reminder-modal-footer">
          <button
            className="reminder-dismiss-btn"
            onClick={handleDismiss}
          >
            Got it! ✓
          </button>
        </div>
      </div>

      <style jsx>{`
        .reminder-modal-overlay {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: rgba(0, 0, 0, 0.7);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 9999;
          opacity: 0;
          transition: opacity 0.3s ease-in-out;
        }

        .reminder-modal-overlay.visible {
          opacity: 1;
        }

        .reminder-modal {
          background: white;
          border-radius: 20px;
          padding: 30px;
          max-width: 500px;
          width: 90%;
          box-shadow: 0 10px 40px rgba(0, 0, 0, 0.3);
          transform: scale(0.9);
          transition: transform 0.3s ease-in-out;
        }

        .reminder-modal.visible {
          transform: scale(1);
        }

        .reminder-modal-header {
          display: flex;
          align-items: center;
          gap: 15px;
          margin-bottom: 25px;
          padding-bottom: 15px;
          border-bottom: 3px solid #f0f0f0;
        }

        .reminder-icon {
          font-size: 40px;
          animation: ring 1s ease-in-out infinite;
        }

        @keyframes ring {
          0%, 100% { transform: rotate(-5deg); }
          50% { transform: rotate(5deg); }
        }

        .reminder-modal-header h2 {
          font-size: 32px;
          color: #333;
          margin: 0;
          font-weight: 600;
        }

        .reminder-modal-body {
          margin-bottom: 30px;
        }

        .reminder-text {
          font-size: 26px;
          color: #222;
          line-height: 1.5;
          margin-bottom: 15px;
          font-weight: 500;
        }

        .reminder-time {
          font-size: 18px;
          color: #666;
          margin-top: 10px;
        }

        .reminder-modal-footer {
          display: flex;
          justify-content: center;
        }

        .reminder-dismiss-btn {
          background: #4CAF50;
          color: white;
          border: none;
          border-radius: 50px;
          padding: 18px 50px;
          font-size: 24px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.3s ease;
          box-shadow: 0 4px 15px rgba(76, 175, 80, 0.3);
        }

        .reminder-dismiss-btn:hover {
          background: #45a049;
          transform: translateY(-2px);
          box-shadow: 0 6px 20px rgba(76, 175, 80, 0.4);
        }

        .reminder-dismiss-btn:active {
          transform: translateY(0);
        }

        @media (max-width: 640px) {
          .reminder-modal {
            padding: 20px;
            width: 95%;
          }

          .reminder-modal-header h2 {
            font-size: 28px;
          }

          .reminder-text {
            font-size: 22px;
          }

          .reminder-dismiss-btn {
            font-size: 20px;
            padding: 15px 40px;
          }
        }
      `}</style>
    </div>
  );
};

export default ReminderModal;