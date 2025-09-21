// Utility functions for managing reminders
// This module handles scheduling, notifications, and time parsing

class ReminderManager {
  constructor() {
    // Store active reminders
    this.reminders = [];
    this.reminderId = 0;

    // Don't initialize browser features on server side
    this.isInitialized = false;
  }

  // Initialize browser features when first accessed
  initializeIfNeeded() {
    if (typeof window !== 'undefined' && !this.isInitialized) {
      this.isInitialized = true;
      this.requestNotificationPermission();
    }
  }

  // Request permission for browser notifications
  async requestNotificationPermission() {
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      try {
        const permission = await Notification.requestPermission();
        console.log('Notification permission:', permission);
        return permission;
      } catch (error) {
        console.error('Error requesting notification permission:', error);
        return 'denied';
      }
    }
    return Notification.permission;
  }

  // Parse user input for time (e.g., "in 20 minutes", "at 7 pm", "in 2 hours")
  parseTimeInput(timeString) {
    const now = new Date();
    const lowerTimeString = timeString.toLowerCase().trim();

    // Handle "in X minutes/hours" format
    if (lowerTimeString.includes('in ')) {
      const match = lowerTimeString.match(/in (\d+)\s*(minute|min|hour|hr|second|sec)/i);
      if (match) {
        const amount = parseInt(match[1]);
        const unit = match[2].toLowerCase();

        let milliseconds = 0;
        if (unit.startsWith('min')) {
          milliseconds = amount * 60 * 1000;
        } else if (unit.startsWith('hour') || unit.startsWith('hr')) {
          milliseconds = amount * 60 * 60 * 1000;
        } else if (unit.startsWith('sec')) {
          milliseconds = amount * 1000;
        }

        return {
          time: new Date(now.getTime() + milliseconds),
          milliseconds: milliseconds,
          originalInput: timeString
        };
      }
    }

    // Handle "at HH:MM am/pm" format
    if (lowerTimeString.includes('at ')) {
      const timeMatch = lowerTimeString.match(/at (\d{1,2}):?(\d{2})?\s*(am|pm|a\.m\.|p\.m\.)?/i);
      if (timeMatch) {
        let hours = parseInt(timeMatch[1]);
        const minutes = timeMatch[2] ? parseInt(timeMatch[2]) : 0;
        const period = timeMatch[3];

        // Convert to 24-hour format if AM/PM is specified
        if (period) {
          if (period.toLowerCase().startsWith('p') && hours !== 12) {
            hours += 12;
          } else if (period.toLowerCase().startsWith('a') && hours === 12) {
            hours = 0;
          }
        }

        const reminderTime = new Date(now);
        reminderTime.setHours(hours, minutes, 0, 0);

        // If the time has already passed today, set it for tomorrow
        if (reminderTime <= now) {
          reminderTime.setDate(reminderTime.getDate() + 1);
        }

        return {
          time: reminderTime,
          milliseconds: reminderTime.getTime() - now.getTime(),
          originalInput: timeString
        };
      }
    }

    // Default fallback - 5 minutes
    return {
      time: new Date(now.getTime() + 5 * 60 * 1000),
      milliseconds: 5 * 60 * 1000,
      originalInput: timeString
    };
  }

  // Schedule a reminder
  scheduleReminder(text, timeString, onReminderCallback) {
    this.initializeIfNeeded();
    const parsedTime = this.parseTimeInput(timeString);
    const reminderId = ++this.reminderId;

    const reminder = {
      id: reminderId,
      text: text,
      scheduledTime: parsedTime.time,
      originalTimeInput: parsedTime.originalInput,
      createdAt: new Date(),
      triggered: false
    };

    // Set timeout to trigger the reminder
    const timeoutId = setTimeout(() => {
      this.triggerReminder(reminder, onReminderCallback);
    }, parsedTime.milliseconds);

    reminder.timeoutId = timeoutId;
    this.reminders.push(reminder);

    return reminder;
  }

  // Trigger a reminder (show notification or fallback)
  async triggerReminder(reminder, onReminderCallback) {
    reminder.triggered = true;

    // Try to show browser notification first
    const notificationShown = await this.showNotification(reminder);

    // If notification failed or was denied, use fallback
    if (!notificationShown && onReminderCallback) {
      onReminderCallback(reminder);
    }
  }

  // Show browser notification
  async showNotification(reminder) {
    // Check if notifications are supported and permitted
    if (!('Notification' in window)) {
      console.log('Browser does not support notifications');
      return false;
    }

    const permission = await this.requestNotificationPermission();

    if (permission !== 'granted') {
      console.log('Notification permission not granted');
      return false;
    }

    try {
      // Create the notification
      const notification = new Notification('Grandma\'s Reminder', {
        body: reminder.text,
        icon: '/favicon.ico',
        badge: '/favicon.ico',
        tag: `reminder-${reminder.id}`,
        requireInteraction: true, // Keep notification visible until user interacts
        timestamp: reminder.scheduledTime.getTime(),
        data: reminder
      });

      // Handle notification click
      notification.onclick = function() {
        if (typeof window !== 'undefined') {
          window.focus();
        }
        notification.close();
      };

      // Auto-close after 30 seconds if not interacted
      setTimeout(() => {
        notification.close();
      }, 30000);

      return true;
    } catch (error) {
      console.error('Error showing notification:', error);
      return false;
    }
  }

  // Cancel a reminder
  cancelReminder(reminderId) {
    const reminderIndex = this.reminders.findIndex(r => r.id === reminderId);
    if (reminderIndex !== -1) {
      const reminder = this.reminders[reminderIndex];
      if (reminder.timeoutId) {
        clearTimeout(reminder.timeoutId);
      }
      this.reminders.splice(reminderIndex, 1);
      return true;
    }
    return false;
  }

  // Get all active reminders
  getActiveReminders() {
    return this.reminders.filter(r => !r.triggered);
  }

  // Format time for display
  formatTime(date) {
    const hours = date.getHours();
    const minutes = date.getMinutes();
    const ampm = hours >= 12 ? 'PM' : 'AM';
    const displayHours = hours % 12 || 12;
    const displayMinutes = minutes < 10 ? '0' + minutes : minutes;
    return `${displayHours}:${displayMinutes} ${ampm}`;
  }
}

// Lazy singleton pattern to avoid module-level instantiation
let reminderManagerInstance = null;

const getReminderManager = () => {
  if (!reminderManagerInstance) {
    reminderManagerInstance = new ReminderManager();
  }
  return reminderManagerInstance;
};

export default getReminderManager;