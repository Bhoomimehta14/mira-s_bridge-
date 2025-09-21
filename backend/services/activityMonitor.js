/**
 * Activity Monitor Service
 * Runs scheduled jobs to check for inactive users and send alerts
 */

import cron from 'node-cron';
import User from '../models/User.js';
import AlertLog from '../models/AlertLog.js';
import notificationService from './notificationService.js';
import logger from '../utils/logger.js';

class ActivityMonitor {
  constructor() {
    this.isRunning = false;
    this.cronJob = null;
    this.checkInterval = parseInt(process.env.CHECK_INTERVAL_MINUTES) || 5;
    this.inactivityThreshold = parseInt(process.env.INACTIVITY_THRESHOLD_MINUTES) || 30;
  }

  /**
   * Start the monitoring service
   */
  start() {
    if (this.isRunning) {
      logger.warn('Activity monitor is already running');
      return;
    }

    // Schedule cron job to run every X minutes
    const cronPattern = `*/${this.checkInterval} * * * *`;

    this.cronJob = cron.schedule(cronPattern, async () => {
      await this.checkInactiveUsers();
    });

    this.isRunning = true;
    logger.info(`Activity monitor started - checking every ${this.checkInterval} minutes`);

    // Run initial check
    this.checkInactiveUsers();
  }

  /**
   * Stop the monitoring service
   */
  stop() {
    if (this.cronJob) {
      this.cronJob.stop();
      this.cronJob = null;
      this.isRunning = false;
      logger.info('Activity monitor stopped');
    }
  }

  /**
   * Check for inactive users and send alerts
   */
  async checkInactiveUsers() {
    try {
      logger.debug('Checking for inactive users...');

      // Find users who have been inactive
      const inactiveUsers = await User.findInactiveUsers(this.inactivityThreshold);

      logger.info(`Found ${inactiveUsers.length} inactive users`);

      // Process each inactive user
      for (const user of inactiveUsers) {
        await this.processInactiveUser(user);
      }

      // Check for users who have become active again
      await this.checkReactivatedUsers();

    } catch (error) {
      logger.error('Error checking inactive users:', error);
    }
  }

  /**
   * Process a single inactive user
   */
  async processInactiveUser(user) {
    try {
      // Calculate inactivity duration
      const inactivityMinutes = Math.floor((Date.now() - user.lastActivity.getTime()) / (1000 * 60));

      // Check if we should send an alert
      if (!user.shouldSendAlert()) {
        logger.debug(`Skipping alert for user ${user.userId} - conditions not met`);
        return;
      }

      // Check if user has custom threshold
      const userThreshold = user.settings?.inactivityThresholdMinutes || this.inactivityThreshold;
      if (inactivityMinutes < userThreshold) {
        return;
      }

      logger.info(`Processing inactivity alert for user ${user.userId} - inactive for ${inactivityMinutes} minutes`);

      // Create alert log entry
      const alertLog = new AlertLog({
        userId: user.userId,
        userName: user.name,
        alertType: 'inactivity',
        severity: this.calculateSeverity(inactivityMinutes),
        triggerReason: `User inactive for ${inactivityMinutes} minutes`,
        inactivityDuration: {
          minutes: inactivityMinutes,
          lastActivityTime: user.lastActivity
        },
        channels: [],
        metadata: {
          deviceInfo: user.metadata?.deviceInfo,
          location: user.location
        }
      });

      // Determine notification channels
      const channels = user.settings?.preferredAlertChannels || ['email'];

      // Prepare alert data
      const alertData = {
        user: user.toObject(),
        alert: {
          type: 'inactivity',
          severity: alertLog.severity,
          message: `${user.name} has been inactive for ${inactivityMinutes} minutes. Their last activity was at ${user.lastActivity.toLocaleString()}.`,
          inactivityMinutes,
          metadata: alertLog.metadata
        },
        channels
      };

      // Send notifications through all channels
      const notificationResults = await notificationService.sendAlert(alertData);

      // Update alert log with notification results
      for (const [channel, result] of Object.entries(notificationResults)) {
        if (result) {
          alertLog.channels.push({
            type: channel,
            status: result.status,
            recipients: result.recipients || [],
            sentAt: new Date(),
            response: JSON.stringify(result),
            error: result.error
          });
        }
      }

      await alertLog.save();

      // Mark user as inactive with alert sent
      await user.markInactive();

      logger.info(`Inactivity alert sent for user ${user.userId}`);

      // Check if escalation is needed
      if (inactivityMinutes > userThreshold * 2) {
        await this.escalateAlert(user, alertLog, inactivityMinutes);
      }

    } catch (error) {
      logger.error(`Error processing inactive user ${user.userId}:`, error);
    }
  }

  /**
   * Check for users who have become active again
   */
  async checkReactivatedUsers() {
    try {
      // Find users who were marked inactive but have recent activity
      const reactivatedUsers = await User.find({
        isActive: false,
        inactivityAlertSent: true,
        lastActivity: { $gte: new Date(Date.now() - this.inactivityThreshold * 60 * 1000) }
      });

      for (const user of reactivatedUsers) {
        await this.processReactivatedUser(user);
      }

    } catch (error) {
      logger.error('Error checking reactivated users:', error);
    }
  }

  /**
   * Process a user who has become active again
   */
  async processReactivatedUser(user) {
    try {
      logger.info(`User ${user.userId} has reactivated`);

      // Mark user as active
      user.isActive = true;
      user.inactivityAlertSent = false;
      await user.save();

      // Find and resolve previous alerts
      const unresolvedAlerts = await AlertLog.getUnresolvedAlerts(user.userId);

      for (const alert of unresolvedAlerts) {
        if (alert.alertType === 'inactivity') {
          await alert.markResolved('user_activity', 'User became active again');
        }
      }

      // Create reactivation alert
      const reactivationAlert = new AlertLog({
        userId: user.userId,
        userName: user.name,
        alertType: 'reactivation',
        severity: 'low',
        triggerReason: 'User became active after inactivity period',
        resolved: true,
        resolvedAt: new Date(),
        resolvedBy: 'user_activity',
        channels: []
      });

      await reactivationAlert.save();

      // Send reactivation notification (optional)
      if (process.env.SEND_REACTIVATION_ALERTS === 'true') {
        const alertData = {
          user: user.toObject(),
          alert: {
            type: 'reactivation',
            severity: 'low',
            message: `Good news! ${user.name} is active again after being inactive.`,
            metadata: {}
          },
          channels: ['email']
        };

        await notificationService.sendAlert(alertData);
      }

    } catch (error) {
      logger.error(`Error processing reactivated user ${user.userId}:`, error);
    }
  }

  /**
   * Escalate alert for critical cases
   */
  async escalateAlert(user, alertLog, inactivityMinutes) {
    try {
      logger.warn(`Escalating alert for user ${user.userId} - inactive for ${inactivityMinutes} minutes`);

      // Update alert severity
      alertLog.severity = 'critical';

      // Get escalation contacts (could be different from regular emergency contacts)
      const escalationContacts = user.emergencyContacts?.filter(c => c.priority === 1) || [];

      // Send escalation notifications
      if (escalationContacts.length > 0) {
        const escalationData = {
          user: user.toObject(),
          alert: {
            type: 'inactivity',
            severity: 'critical',
            message: `URGENT: ${user.name} has been inactive for ${inactivityMinutes} minutes. Immediate attention required!`,
            inactivityMinutes,
            metadata: { escalated: true }
          },
          channels: ['email', 'sms', 'webhook']
        };

        await notificationService.sendAlert(escalationData);
      }

      // Update alert log
      await alertLog.escalate(escalationContacts.map(c => c.name));

    } catch (error) {
      logger.error(`Error escalating alert for user ${user.userId}:`, error);
    }
  }

  /**
   * Calculate alert severity based on inactivity duration
   */
  calculateSeverity(inactivityMinutes) {
    if (inactivityMinutes < 60) return 'low';
    if (inactivityMinutes < 120) return 'medium';
    if (inactivityMinutes < 240) return 'high';
    return 'critical';
  }

  /**
   * Get monitoring statistics
   */
  async getStatistics() {
    try {
      const totalUsers = await User.countDocuments();
      const activeUsers = await User.countDocuments({ isActive: true });
      const inactiveUsers = await User.countDocuments({ isActive: false });

      const recentAlerts = await AlertLog.getRecentAlerts(24);
      const unresolvedAlerts = await AlertLog.getUnresolvedAlerts();

      return {
        monitoring: {
          isRunning: this.isRunning,
          checkInterval: this.checkInterval,
          inactivityThreshold: this.inactivityThreshold
        },
        users: {
          total: totalUsers,
          active: activeUsers,
          inactive: inactiveUsers
        },
        alerts: {
          recent24h: recentAlerts.length,
          unresolved: unresolvedAlerts.length
        }
      };
    } catch (error) {
      logger.error('Error getting statistics:', error);
      return null;
    }
  }
}

// Export singleton instance
const activityMonitor = new ActivityMonitor();
export default activityMonitor;