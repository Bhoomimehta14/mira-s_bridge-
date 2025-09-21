/**
 * Notification Service
 * Handles multi-channel notifications (Email, SMS, Webhook)
 */

import nodemailer from 'nodemailer';
import twilio from 'twilio';
import axios from 'axios';
import logger from '../utils/logger.js';

class NotificationService {
  constructor() {
    this.initializeChannels();
  }

  initializeChannels() {
    // Initialize Email
    if (process.env.EMAIL_ENABLED === 'true') {
      this.emailTransporter = nodemailer.createTransporter({
        service: process.env.EMAIL_SERVICE,
        host: process.env.EMAIL_HOST,
        port: parseInt(process.env.EMAIL_PORT),
        secure: process.env.EMAIL_SECURE === 'true',
        auth: {
          user: process.env.EMAIL_USER,
          pass: process.env.EMAIL_PASSWORD
        }
      });

      // Verify email configuration
      this.emailTransporter.verify().then(() => {
        logger.info('Email service initialized successfully');
      }).catch(err => {
        logger.error('Email service initialization failed:', err);
      });
    }

    // Initialize SMS (Twilio)
    if (process.env.SMS_ENABLED === 'true') {
      try {
        this.twilioClient = twilio(
          process.env.TWILIO_ACCOUNT_SID,
          process.env.TWILIO_AUTH_TOKEN
        );
        logger.info('SMS service initialized successfully');
      } catch (err) {
        logger.error('SMS service initialization failed:', err);
      }
    }

    // Webhook configuration
    if (process.env.WEBHOOK_ENABLED === 'true') {
      this.webhookConfig = {
        url: process.env.WEBHOOK_URL,
        secret: process.env.WEBHOOK_SECRET,
        retryAttempts: parseInt(process.env.WEBHOOK_RETRY_ATTEMPTS) || 3,
        timeout: parseInt(process.env.WEBHOOK_TIMEOUT_MS) || 5000
      };
      logger.info('Webhook service configured');
    }
  }

  /**
   * Send notification through all configured channels
   */
  async sendAlert(alertData) {
    const results = {
      email: null,
      sms: null,
      webhook: null
    };

    const { user, alert, channels = ['email'] } = alertData;

    // Send through requested channels
    const promises = [];

    if (channels.includes('email') && process.env.EMAIL_ENABLED === 'true') {
      promises.push(
        this.sendEmail(user, alert)
          .then(result => { results.email = { status: 'sent', ...result }; })
          .catch(err => { results.email = { status: 'failed', error: err.message }; })
      );
    }

    if (channels.includes('sms') && process.env.SMS_ENABLED === 'true') {
      promises.push(
        this.sendSMS(user, alert)
          .then(result => { results.sms = { status: 'sent', ...result }; })
          .catch(err => { results.sms = { status: 'failed', error: err.message }; })
      );
    }

    if (channels.includes('webhook') && process.env.WEBHOOK_ENABLED === 'true') {
      promises.push(
        this.sendWebhook(user, alert)
          .then(result => { results.webhook = { status: 'sent', ...result }; })
          .catch(err => { results.webhook = { status: 'failed', error: err.message }; })
      );
    }

    await Promise.allSettled(promises);

    logger.info('Alert sent', { userId: user.userId, results });
    return results;
  }

  /**
   * Send email notification
   */
  async sendEmail(user, alert) {
    if (!this.emailTransporter) {
      throw new Error('Email service not configured');
    }

    // Get recipients
    const recipients = this.getEmailRecipients(user);
    if (recipients.length === 0) {
      throw new Error('No email recipients configured');
    }

    const emailContent = this.formatEmailContent(user, alert);

    const mailOptions = {
      from: process.env.EMAIL_FROM,
      to: recipients.join(', '),
      subject: emailContent.subject,
      text: emailContent.text,
      html: emailContent.html
    };

    const info = await this.emailTransporter.sendMail(mailOptions);

    logger.info('Email sent', {
      messageId: info.messageId,
      recipients,
      userId: user.userId
    });

    return {
      messageId: info.messageId,
      recipients,
      timestamp: new Date()
    };
  }

  /**
   * Send SMS notification
   */
  async sendSMS(user, alert) {
    if (!this.twilioClient) {
      throw new Error('SMS service not configured');
    }

    const recipients = this.getSMSRecipients(user);
    if (recipients.length === 0) {
      throw new Error('No SMS recipients configured');
    }

    const message = this.formatSMSContent(user, alert);
    const results = [];

    for (const phoneNumber of recipients) {
      try {
        const result = await this.twilioClient.messages.create({
          body: message,
          from: process.env.TWILIO_PHONE_NUMBER,
          to: phoneNumber
        });

        results.push({
          to: phoneNumber,
          sid: result.sid,
          status: 'sent'
        });

        logger.info('SMS sent', {
          sid: result.sid,
          to: phoneNumber,
          userId: user.userId
        });
      } catch (err) {
        results.push({
          to: phoneNumber,
          status: 'failed',
          error: err.message
        });

        logger.error('SMS failed', {
          to: phoneNumber,
          error: err.message,
          userId: user.userId
        });
      }
    }

    return { results, timestamp: new Date() };
  }

  /**
   * Send webhook notification
   */
  async sendWebhook(user, alert, retryCount = 0) {
    if (!this.webhookConfig) {
      throw new Error('Webhook service not configured');
    }

    const payload = {
      timestamp: new Date().toISOString(),
      alertType: alert.type,
      severity: alert.severity,
      user: {
        userId: user.userId,
        name: user.name,
        lastActivity: user.lastActivity,
        inactivityMinutes: alert.inactivityMinutes
      },
      message: alert.message,
      metadata: alert.metadata || {}
    };

    // Add HMAC signature for security
    const signature = this.generateWebhookSignature(payload);

    try {
      const response = await axios.post(this.webhookConfig.url, payload, {
        headers: {
          'Content-Type': 'application/json',
          'X-Webhook-Signature': signature,
          'X-Alert-Type': alert.type,
          'X-User-Id': user.userId
        },
        timeout: this.webhookConfig.timeout
      });

      logger.info('Webhook sent', {
        userId: user.userId,
        status: response.status,
        url: this.webhookConfig.url
      });

      return {
        status: response.status,
        data: response.data,
        timestamp: new Date()
      };
    } catch (err) {
      logger.error('Webhook failed', {
        userId: user.userId,
        error: err.message,
        retryCount
      });

      // Retry logic
      if (retryCount < this.webhookConfig.retryAttempts) {
        logger.info('Retrying webhook', {
          userId: user.userId,
          retryCount: retryCount + 1
        });

        // Wait before retry (exponential backoff)
        await new Promise(resolve => setTimeout(resolve, Math.pow(2, retryCount) * 1000));
        return this.sendWebhook(user, alert, retryCount + 1);
      }

      throw err;
    }
  }

  /**
   * Format email content
   */
  formatEmailContent(user, alert) {
    const inactivityHours = Math.floor(alert.inactivityMinutes / 60);
    const inactivityMinutes = alert.inactivityMinutes % 60;

    const subject = `⚠️ ${alert.severity.toUpperCase()} Alert: ${user.name} - ${alert.type}`;

    const text = `
ELDERLY CARE ALERT SYSTEM
========================

Alert Type: ${alert.type}
Severity: ${alert.severity}
Time: ${new Date().toLocaleString()}

User Information:
- Name: ${user.name}
- ID: ${user.userId}
- Last Activity: ${new Date(user.lastActivity).toLocaleString()}
- Inactive Duration: ${inactivityHours}h ${inactivityMinutes}m

${alert.message}

Emergency Contacts:
${user.emergencyContacts?.map(c => `- ${c.name} (${c.relationship}): ${c.phone || c.email}`).join('\n') || 'None configured'}

Please check on ${user.name} immediately.

---
This is an automated alert from the Elderly Care System.
    `;

    const html = `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: #ff6b6b; color: white; padding: 20px; border-radius: 10px 10px 0 0; }
    .content { background: #f9f9f9; padding: 20px; border-radius: 0 0 10px 10px; }
    .alert-badge { display: inline-block; padding: 5px 10px; border-radius: 5px; font-weight: bold; }
    .severity-high { background: #ff4444; color: white; }
    .severity-medium { background: #ffaa00; color: white; }
    .severity-low { background: #44ff44; color: black; }
    .info-grid { display: grid; grid-template-columns: 150px 1fr; gap: 10px; margin: 20px 0; }
    .info-label { font-weight: bold; color: #666; }
    .emergency-contacts { background: white; padding: 15px; border-radius: 5px; margin-top: 20px; }
    .action-required { background: #fff3cd; border: 1px solid #ffc107; padding: 15px; border-radius: 5px; margin: 20px 0; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>⚠️ Elderly Care Alert</h1>
      <span class="alert-badge severity-${alert.severity}">${alert.severity.toUpperCase()}</span>
    </div>

    <div class="content">
      <div class="action-required">
        <strong>⚡ Immediate Action Required</strong><br>
        ${alert.message}
      </div>

      <div class="info-grid">
        <div class="info-label">User:</div>
        <div>${user.name} (ID: ${user.userId})</div>

        <div class="info-label">Alert Type:</div>
        <div>${alert.type}</div>

        <div class="info-label">Last Activity:</div>
        <div>${new Date(user.lastActivity).toLocaleString()}</div>

        <div class="info-label">Inactive Duration:</div>
        <div><strong>${inactivityHours}h ${inactivityMinutes}m</strong></div>

        <div class="info-label">Location:</div>
        <div>${user.location?.address || 'Not available'}</div>
      </div>

      <div class="emergency-contacts">
        <h3>📞 Emergency Contacts</h3>
        ${user.emergencyContacts?.length ?
          user.emergencyContacts.map(c => `
            <p><strong>${c.name}</strong> (${c.relationship})<br>
            ${c.phone ? `Phone: ${c.phone}<br>` : ''}
            ${c.email ? `Email: ${c.email}` : ''}</p>
          `).join('') :
          '<p>No emergency contacts configured</p>'
        }
      </div>

      <hr style="margin: 20px 0; border: none; border-top: 1px solid #ddd;">

      <p style="font-size: 12px; color: #666;">
        Generated at ${new Date().toLocaleString()}<br>
        Elderly Care Monitoring System - Automated Alert
      </p>
    </div>
  </div>
</body>
</html>
    `;

    return { subject, text, html };
  }

  /**
   * Format SMS content
   */
  formatSMSContent(user, alert) {
    const inactivityHours = Math.floor(alert.inactivityMinutes / 60);
    const inactivityMinutes = alert.inactivityMinutes % 60;

    return `ALERT: ${user.name} has been inactive for ${inactivityHours}h ${inactivityMinutes}m. Last activity: ${new Date(user.lastActivity).toLocaleTimeString()}. Please check immediately.`;
  }

  /**
   * Get email recipients
   */
  getEmailRecipients(user) {
    const recipients = [];

    // Add configured alert emails
    if (process.env.ALERT_EMAIL_TO) {
      recipients.push(...process.env.ALERT_EMAIL_TO.split(',').map(e => e.trim()));
    }

    // Add user's emergency contacts
    if (user.emergencyContacts) {
      user.emergencyContacts
        .filter(c => c.email)
        .forEach(c => recipients.push(c.email));
    }

    return [...new Set(recipients)]; // Remove duplicates
  }

  /**
   * Get SMS recipients
   */
  getSMSRecipients(user) {
    const recipients = [];

    // Add configured alert phones
    if (process.env.ALERT_SMS_TO) {
      recipients.push(...process.env.ALERT_SMS_TO.split(',').map(p => p.trim()));
    }

    // Add user's emergency contacts
    if (user.emergencyContacts) {
      user.emergencyContacts
        .filter(c => c.phone)
        .forEach(c => recipients.push(c.phone));
    }

    return [...new Set(recipients)]; // Remove duplicates
  }

  /**
   * Generate webhook signature for security
   */
  generateWebhookSignature(payload) {
    const crypto = require('crypto');
    return crypto
      .createHmac('sha256', this.webhookConfig.secret)
      .update(JSON.stringify(payload))
      .digest('hex');
  }
}

// Export singleton instance
const notificationService = new NotificationService();
export default notificationService;