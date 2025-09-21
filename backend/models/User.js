/**
 * User Model
 * Stores user information and activity tracking data
 */

import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  userId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },

  name: {
    type: String,
    required: true
  },

  email: {
    type: String,
    required: false,
    lowercase: true,
    trim: true
  },

  phone: {
    type: String,
    required: false
  },

  emergencyContacts: [{
    name: String,
    relationship: String,
    email: String,
    phone: String,
    priority: {
      type: Number,
      default: 1
    }
  }],

  lastActivity: {
    type: Date,
    default: Date.now,
    index: true
  },

  lastActivityType: {
    type: String,
    enum: ['voice', 'button', 'app', 'motion', 'manual', 'other'],
    default: 'manual'
  },

  lastActivityDetails: {
    type: String,
    default: ''
  },

  isActive: {
    type: Boolean,
    default: true
  },

  inactivityAlertSent: {
    type: Boolean,
    default: false
  },

  lastAlertSentAt: {
    type: Date,
    default: null
  },

  settings: {
    inactivityThresholdMinutes: {
      type: Number,
      default: 30
    },
    alertEnabled: {
      type: Boolean,
      default: true
    },
    quietHoursStart: {
      type: String,
      default: '22:00'
    },
    quietHoursEnd: {
      type: String,
      default: '08:00'
    },
    preferredAlertChannels: [{
      type: String,
      enum: ['email', 'sms', 'webhook', 'push'],
      default: ['email']
    }]
  },

  healthStatus: {
    conditions: [String],
    medications: [String],
    notes: String
  },

  location: {
    address: String,
    coordinates: {
      latitude: Number,
      longitude: Number
    },
    timezone: {
      type: String,
      default: 'America/New_York'
    }
  },

  metadata: {
    registeredAt: {
      type: Date,
      default: Date.now
    },
    lastModified: {
      type: Date,
      default: Date.now
    },
    deviceInfo: {
      type: String
    },
    appVersion: {
      type: String
    }
  }
}, {
  timestamps: true,
  versionKey: false
});

// Indexes for performance
userSchema.index({ lastActivity: 1, isActive: 1 });
userSchema.index({ 'emergencyContacts.email': 1 });

// Instance methods
userSchema.methods.updateActivity = function(activityType = 'manual', details = '') {
  this.lastActivity = new Date();
  this.lastActivityType = activityType;
  this.lastActivityDetails = details;

  // Reset alert status when user becomes active
  if (this.inactivityAlertSent) {
    this.inactivityAlertSent = false;
    this.isActive = true;
  }

  return this.save();
};

userSchema.methods.markInactive = function() {
  this.isActive = false;
  this.inactivityAlertSent = true;
  this.lastAlertSentAt = new Date();
  return this.save();
};

userSchema.methods.isInQuietHours = function() {
  const now = new Date();
  const currentTime = now.getHours() * 60 + now.getMinutes();

  const [startHour, startMin] = this.settings.quietHoursStart.split(':').map(Number);
  const [endHour, endMin] = this.settings.quietHoursEnd.split(':').map(Number);

  const quietStart = startHour * 60 + startMin;
  const quietEnd = endHour * 60 + endMin;

  if (quietStart <= quietEnd) {
    return currentTime >= quietStart && currentTime <= quietEnd;
  } else {
    return currentTime >= quietStart || currentTime <= quietEnd;
  }
};

userSchema.methods.shouldSendAlert = function() {
  // Don't send if alerts disabled
  if (!this.settings.alertEnabled) return false;

  // Don't send during quiet hours
  if (this.isInQuietHours()) return false;

  // Check if enough time has passed since last alert
  if (this.lastAlertSentAt) {
    const hoursSinceLastAlert = (Date.now() - this.lastAlertSentAt.getTime()) / (1000 * 60 * 60);
    const maxFrequency = parseInt(process.env.MAX_ALERT_FREQUENCY_HOURS) || 2;
    if (hoursSinceLastAlert < maxFrequency) return false;
  }

  return true;
};

// Static methods
userSchema.statics.findInactiveUsers = async function(thresholdMinutes) {
  const threshold = thresholdMinutes || parseInt(process.env.INACTIVITY_THRESHOLD_MINUTES) || 30;
  const cutoffTime = new Date(Date.now() - threshold * 60 * 1000);

  return this.find({
    isActive: true,
    lastActivity: { $lt: cutoffTime },
    'settings.alertEnabled': true
  });
};

const User = mongoose.model('User', userSchema);

export default User;