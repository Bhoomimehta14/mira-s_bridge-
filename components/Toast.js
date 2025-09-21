import React, { useEffect } from 'react';

const Toast = ({ message, onClose, duration = 8000, type = 'default' }) => {
  useEffect(() => {
    const timer = setTimeout(() => {
      onClose();
    }, duration);

    return () => clearTimeout(timer);
  }, [duration, onClose]);

  // Choose icon based on message type
  const getIcon = () => {
    if (message.includes('WhatsApp')) return '💬';
    if (message.includes('No more messages')) return '📭';
    return '💊';
  };

  return (
    <div className="toast flex items-start justify-between max-w-md">
      <div className="flex items-start space-x-3">
        <span className="text-2xl flex-shrink-0 mt-1">{getIcon()}</span>
        <p className="font-medium text-sm leading-relaxed">{message}</p>
      </div>
      <button
        onClick={onClose}
        className="ml-4 text-white/80 hover:text-white transition-colors"
        aria-label="Close notification"
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
};

export default Toast;