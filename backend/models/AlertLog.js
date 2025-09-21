/**
 * Alert Log Model
 * Tracks all alerts sent for audit and analytics purposes
 */

import mongoose from 'mongoose';

const alertLogSchema = new mongoose.Schema({
  userId: {
    type: String,
    required: true,
    index: true
  },

  userName: {
    type: String,
    required: true
  },

  alertType: {
    type: String,
    enum: ['inactivity', 'reactivation', 'emergency', 'medication', 'health', 'system'],
    required: true,
    index: true
  },

  severity: {
    type: String,
    enum: ['low', 'medium', 'high', 'critical'],
    default: 'medium'
  },

  triggerReason: {
    type: String,
    required: true
  },

  inactivityDuration: {
    minutes: Number,
    lastActivityTime: Date
  },

  channels: [{
    type: {
      type: String,
      enum: ['email', 'sms', 'webhook', 'push'],
      required: true
    },
    status: {
      type: String,
      enum: ['pending', 'sent', 'failed', 'retry'],
      default: 'pending'
    },
    recipients: [String],
    sentAt: Date,
    response: String,
    error: String,
    retryCount: {
      type: Number,
      default: 0
    }
  }],

  resolved: {
    type: Boolean,
    default: false
  },

  resolvedAt: Date,

  resolvedBy: {
    type: String,
    enum: ['user_activity', 'manual', 'timeout', 'system'],
    default: null
  },

  notes: String,

  metadata: {
    deviceInfo: String,
    location: {
      address: String,
      coordinates: {
        latitude: Number,
        longitude: Number
      }
    },
    weatherConditions: String,
    systemHealth: {
      batteryLevel: Number,
      signalStrength: Number,
      connectionType: String
    }
  },

  escalation: {
    level: {
      type: Number,
      default: 1
    },
    escalatedAt: Date,
    escalatedTo: [String]
  },

  acknowledgements: [{
    acknowledgedBy: String,
    acknowledgedAt: Date,
    method: String,
    notes: String
  }]
}, {
  timestamps: true,
  versionKey: false
});

// Indexes for performance
alertLogSchema.index({ createdAt: -1 });
alertLogSchema.index({ userId: 1, createdAt: -1 });
alertLogSchema.index({ alertType: 1, resolved: 1 });
alertLogSchema.index({ 'channels.status': 1 });

// Instance methods
alertLogSchema.methods.markResolved = function(resolvedBy = 'system', notes = '') {
  this.resolved = true;
  this.resolvedAt = new Date();
  this.resolvedBy = resolvedBy;
  if (notes) this.notes = notes;
  return this.save();
};

alertLogSchema.methods.updateChannelStatus = function(channelType, status, response = null, error = null) {
  const channel = this.channels.find(c => c.type === channelType);
  if (channel) {
    channel.status = status;
    channel.sentAt = new Date();
    if (response) channel.response = response;
    if (error) channel.error = error;
    if (status === 'retry') channel.retryCount++;
  }
  return this.save();
};

alertLogSchema.methods.addAcknowledgement = function(acknowledgedBy, method = 'manual', notes = '') {
  this.acknowledgements.push({
    acknowledgedBy,
    acknowledgedAt: new Date(),
    method,
    notes
  });
  return this.save();
};

alertLogSchema.methods.escalate = function(escalatedTo) {
  this.escalation.level++;
  this.escalation.escalatedAt = new Date();
  this.escalation.escalatedTo = escalatedTo;
  this.severity = 'high';
  return this.save();
};

// Static methods
alertLogSchema.statics.getUnresolvedAlerts = function(userId = null) {
  const query = { resolved: false };
  if (userId) query.userId = userId;
  return this.find(query).sort({ createdAt: -1 });
};

alertLogSchema.statics.getRecentAlerts = function(hours = 24, userId = null) {
  const cutoff = new Date(Date.now() - hours * 60 * 60 * 1000);
  const query = { createdAt: { $gte: cutoff } };
  if (userId) query.userId = userId;
  return this.find(query).sort({ createdAt: -1 });
};

alertLogSchema.statics.getAlertStatistics = async function(startDate, endDate, userId = null) {
  const matchStage = {
    createdAt: {
      $gte: startDate || new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
      $lte: endDate || new Date()
    }
  };
  if (userId) matchStage.userId = userId;

  return this.aggregate([
    { $match: matchStage },
    {
      $group: {
        _id: {
          type: '$alertType',
          severity: '$severity',
          resolved: '$resolved'
        },
        count: { $sum: 1 },
        avgResolutionTime: {
          $avg: {
            $cond: [
              { $and: ['$resolved', '$resolvedAt'] },
              { $subtract: ['$resolvedAt', '$createdAt'] },
              null
            ]
          }
        }
      }
    },
    {
      $group: {
        _id: null,
        byType: {
          $push: {
            type: '$_id.type',
            severity: '$_id.severity',
            resolved: '$_id.resolved',
            count: '$count',
            avgResolutionTime: '$avgResolutionTime'
          }
        },
        total: { $sum: '$count' }
      }
    }
  ]);
};

const AlertLog = mongoose.model('AlertLog', alertLogSchema);

export default AlertLog;