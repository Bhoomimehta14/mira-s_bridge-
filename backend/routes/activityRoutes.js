/**
 * Activity Routes
 * Endpoints for tracking user activity and managing alerts
 */

import express from 'express';
import { body, param, query, validationResult } from 'express-validator';
import User from '../models/User.js';
import AlertLog from '../models/AlertLog.js';
import activityMonitor from '../services/activityMonitor.js';
import logger from '../utils/logger.js';

const router = express.Router();

/**
 * Validation middleware
 */
const handleValidation = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  next();
};

/**
 * POST /activity/:userId
 * Update user activity timestamp
 */
router.post('/activity/:userId',
  [
    param('userId').notEmpty().trim(),
    body('activityType').optional().isIn(['voice', 'button', 'app', 'motion', 'manual', 'other']),
    body('details').optional().isString(),
    body('metadata').optional().isObject()
  ],
  handleValidation,
  async (req, res) => {
    try {
      const { userId } = req.params;
      const { activityType = 'manual', details = '', metadata = {} } = req.body;

      // Find user
      let user = await User.findOne({ userId });

      if (!user) {
        // Auto-create user if not exists (optional - remove in production)
        user = new User({
          userId,
          name: `User ${userId}`,
          settings: {
            inactivityThresholdMinutes: parseInt(process.env.INACTIVITY_THRESHOLD_MINUTES) || 30
          }
        });
        await user.save();
        logger.info(`Auto-created new user: ${userId}`);
      }

      // Check if user was inactive and is now reactivating
      const wasInactive = !user.isActive;

      // Update activity
      await user.updateActivity(activityType, details);

      // Log the activity
      logger.info('User activity recorded', {
        userId,
        activityType,
        wasInactive,
        timestamp: new Date()
      });

      // If user was inactive, log reactivation
      if (wasInactive) {
        const reactivationAlert = new AlertLog({
          userId: user.userId,
          userName: user.name,
          alertType: 'reactivation',
          severity: 'low',
          triggerReason: `User reactivated via ${activityType}`,
          resolved: true,
          resolvedAt: new Date(),
          resolvedBy: 'user_activity'
        });
        await reactivationAlert.save();

        // Resolve any pending inactivity alerts
        await AlertLog.updateMany(
          {
            userId: user.userId,
            alertType: 'inactivity',
            resolved: false
          },
          {
            $set: {
              resolved: true,
              resolvedAt: new Date(),
              resolvedBy: 'user_activity',
              notes: `User reactivated via ${activityType}`
            }
          }
        );
      }

      res.json({
        success: true,
        userId: user.userId,
        lastActivity: user.lastActivity,
        isActive: user.isActive,
        wasReactivated: wasInactive
      });

    } catch (error) {
      logger.error('Error updating user activity:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to update activity'
      });
    }
  }
);

/**
 * GET /activity/:userId
 * Get user activity status
 */
router.get('/activity/:userId',
  [param('userId').notEmpty().trim()],
  handleValidation,
  async (req, res) => {
    try {
      const { userId } = req.params;

      const user = await User.findOne({ userId });

      if (!user) {
        return res.status(404).json({
          success: false,
          error: 'User not found'
        });
      }

      // Calculate inactivity duration
      const inactivityMinutes = Math.floor((Date.now() - user.lastActivity.getTime()) / (1000 * 60));

      res.json({
        success: true,
        userId: user.userId,
        name: user.name,
        lastActivity: user.lastActivity,
        lastActivityType: user.lastActivityType,
        isActive: user.isActive,
        inactivityMinutes,
        inactivityAlertSent: user.inactivityAlertSent,
        settings: user.settings
      });

    } catch (error) {
      logger.error('Error getting user activity:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get activity'
      });
    }
  }
);

/**
 * GET /users
 * Get all users with activity status
 */
router.get('/users',
  [
    query('active').optional().isBoolean(),
    query('limit').optional().isInt({ min: 1, max: 100 }),
    query('offset').optional().isInt({ min: 0 })
  ],
  handleValidation,
  async (req, res) => {
    try {
      const { active, limit = 50, offset = 0 } = req.query;

      const query = {};
      if (active !== undefined) {
        query.isActive = active === 'true';
      }

      const users = await User.find(query)
        .select('-emergencyContacts -healthStatus')
        .limit(parseInt(limit))
        .skip(parseInt(offset))
        .sort({ lastActivity: -1 });

      const total = await User.countDocuments(query);

      // Add inactivity duration to each user
      const usersWithInactivity = users.map(user => {
        const inactivityMinutes = Math.floor((Date.now() - user.lastActivity.getTime()) / (1000 * 60));
        return {
          ...user.toObject(),
          inactivityMinutes
        };
      });

      res.json({
        success: true,
        users: usersWithInactivity,
        pagination: {
          total,
          limit: parseInt(limit),
          offset: parseInt(offset)
        }
      });

    } catch (error) {
      logger.error('Error getting users:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get users'
      });
    }
  }
);

/**
 * POST /users
 * Create or update user
 */
router.post('/users',
  [
    body('userId').notEmpty().trim(),
    body('name').notEmpty().trim(),
    body('email').optional().isEmail(),
    body('phone').optional().isMobilePhone(),
    body('emergencyContacts').optional().isArray(),
    body('settings').optional().isObject()
  ],
  handleValidation,
  async (req, res) => {
    try {
      const userData = req.body;

      let user = await User.findOne({ userId: userData.userId });

      if (user) {
        // Update existing user
        Object.assign(user, userData);
        user.metadata.lastModified = new Date();
      } else {
        // Create new user
        user = new User(userData);
      }

      await user.save();

      logger.info(`User ${user.userId} ${user.isNew ? 'created' : 'updated'}`);

      res.json({
        success: true,
        user: user.toObject(),
        created: !user.isNew
      });

    } catch (error) {
      logger.error('Error creating/updating user:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to save user'
      });
    }
  }
);

/**
 * GET /alerts
 * Get alert logs
 */
router.get('/alerts',
  [
    query('userId').optional().isString(),
    query('type').optional().isIn(['inactivity', 'reactivation', 'emergency', 'medication', 'health', 'system']),
    query('resolved').optional().isBoolean(),
    query('hours').optional().isInt({ min: 1, max: 720 }),
    query('limit').optional().isInt({ min: 1, max: 100 }),
    query('offset').optional().isInt({ min: 0 })
  ],
  handleValidation,
  async (req, res) => {
    try {
      const { userId, type, resolved, hours = 24, limit = 50, offset = 0 } = req.query;

      const query = {};

      if (userId) query.userId = userId;
      if (type) query.alertType = type;
      if (resolved !== undefined) query.resolved = resolved === 'true';

      if (hours) {
        const cutoff = new Date(Date.now() - parseInt(hours) * 60 * 60 * 1000);
        query.createdAt = { $gte: cutoff };
      }

      const alerts = await AlertLog.find(query)
        .limit(parseInt(limit))
        .skip(parseInt(offset))
        .sort({ createdAt: -1 });

      const total = await AlertLog.countDocuments(query);

      res.json({
        success: true,
        alerts,
        pagination: {
          total,
          limit: parseInt(limit),
          offset: parseInt(offset)
        }
      });

    } catch (error) {
      logger.error('Error getting alerts:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get alerts'
      });
    }
  }
);

/**
 * POST /alerts/:alertId/acknowledge
 * Acknowledge an alert
 */
router.post('/alerts/:alertId/acknowledge',
  [
    param('alertId').isMongoId(),
    body('acknowledgedBy').notEmpty().trim(),
    body('notes').optional().isString()
  ],
  handleValidation,
  async (req, res) => {
    try {
      const { alertId } = req.params;
      const { acknowledgedBy, notes = '' } = req.body;

      const alert = await AlertLog.findById(alertId);

      if (!alert) {
        return res.status(404).json({
          success: false,
          error: 'Alert not found'
        });
      }

      await alert.addAcknowledgement(acknowledgedBy, 'manual', notes);

      logger.info(`Alert ${alertId} acknowledged by ${acknowledgedBy}`);

      res.json({
        success: true,
        alert
      });

    } catch (error) {
      logger.error('Error acknowledging alert:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to acknowledge alert'
      });
    }
  }
);

/**
 * POST /alerts/:alertId/resolve
 * Resolve an alert
 */
router.post('/alerts/:alertId/resolve',
  [
    param('alertId').isMongoId(),
    body('resolvedBy').optional().isIn(['user_activity', 'manual', 'timeout', 'system']),
    body('notes').optional().isString()
  ],
  handleValidation,
  async (req, res) => {
    try {
      const { alertId } = req.params;
      const { resolvedBy = 'manual', notes = '' } = req.body;

      const alert = await AlertLog.findById(alertId);

      if (!alert) {
        return res.status(404).json({
          success: false,
          error: 'Alert not found'
        });
      }

      await alert.markResolved(resolvedBy, notes);

      logger.info(`Alert ${alertId} resolved`);

      res.json({
        success: true,
        alert
      });

    } catch (error) {
      logger.error('Error resolving alert:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to resolve alert'
      });
    }
  }
);

/**
 * GET /monitoring/status
 * Get monitoring service status
 */
router.get('/monitoring/status', async (req, res) => {
  try {
    const statistics = await activityMonitor.getStatistics();

    res.json({
      success: true,
      ...statistics
    });

  } catch (error) {
    logger.error('Error getting monitoring status:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get monitoring status'
    });
  }
});

/**
 * POST /monitoring/check
 * Manually trigger inactivity check
 */
router.post('/monitoring/check', async (req, res) => {
  try {
    logger.info('Manual inactivity check triggered');

    // Run check asynchronously
    activityMonitor.checkInactiveUsers()
      .then(() => logger.info('Manual check completed'))
      .catch(err => logger.error('Manual check failed:', err));

    res.json({
      success: true,
      message: 'Inactivity check initiated'
    });

  } catch (error) {
    logger.error('Error triggering manual check:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to trigger check'
    });
  }
});

export default router;