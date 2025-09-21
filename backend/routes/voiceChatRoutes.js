/**
 * Voice Chat Routes
 * Endpoints for voice-based interaction with elderly users
 */

import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs/promises';
import { body, param, validationResult } from 'express-validator';
import voiceChatService from '../services/voiceChatService.js';
import logger from '../utils/logger.js';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = express.Router();

// Configure multer for audio uploads
const storage = multer.diskStorage({
  destination: async (req, file, cb) => {
    const uploadDir = path.join(__dirname, '..', 'uploads', 'audio');
    await fs.mkdir(uploadDir, { recursive: true });
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1E9)}`;
    const ext = path.extname(file.originalname) || '.webm';
    cb(null, `audio-${req.params.userId || 'unknown'}-${uniqueSuffix}${ext}`);
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB max
    files: 1
  },
  fileFilter: (req, file, cb) => {
    // Accept common audio formats
    const allowedMimes = [
      'audio/webm',
      'audio/wav',
      'audio/mpeg',
      'audio/mp3',
      'audio/ogg',
      'audio/x-wav',
      'audio/x-m4a'
    ];

    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`Invalid file type. Accepted formats: ${allowedMimes.join(', ')}`));
    }
  }
});

// Validation middleware
const handleValidation = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  next();
};

/**
 * POST /voice-chat/:userId
 * Process voice message and return AI voice response
 */
router.post('/voice-chat/:userId',
  upload.single('audio'),
  [
    param('userId').notEmpty().trim(),
    body('metadata').optional().isObject()
  ],
  handleValidation,
  async (req, res) => {
    const startTime = Date.now();
    let audioPath = null;

    try {
      const { userId } = req.params;
      const metadata = req.body.metadata || {};

      // Check if file was uploaded
      if (!req.file) {
        return res.status(400).json({
          success: false,
          error: 'No audio file provided'
        });
      }

      audioPath = req.file.path;

      logger.info('Voice chat request received', {
        userId,
        fileSize: req.file.size,
        mimeType: req.file.mimetype,
        metadata
      });

      // Process voice chat
      const result = await voiceChatService.processVoiceChat(audioPath, userId, metadata);

      if (!result.success) {
        return res.status(500).json({
          success: false,
          error: result.error,
          fallbackText: result.aiResponse,
          processingTime: result.processingTime
        });
      }

      // Send audio response
      if (result.audioBuffer) {
        res.setHeader('Content-Type', 'audio/mpeg');
        res.setHeader('X-User-Text', encodeURIComponent(result.userText));
        res.setHeader('X-AI-Response', encodeURIComponent(result.aiResponse));
        res.setHeader('X-Processing-Time', result.processingTime);
        res.setHeader('X-Conversation-Id', result.context.conversationId);

        res.send(result.audioBuffer);
      } else {
        // Return JSON if no audio available
        res.json({
          success: true,
          userText: result.userText,
          aiResponse: result.aiResponse,
          processingTime: result.processingTime,
          audioAvailable: false,
          context: result.context
        });
      }

    } catch (error) {
      logger.error('Voice chat endpoint error', {
        error: error.message,
        stack: error.stack,
        userId: req.params.userId
      });

      res.status(500).json({
        success: false,
        error: 'Voice processing failed',
        message: error.message
      });

    } finally {
      // Clean up uploaded file
      if (audioPath) {
        try {
          await fs.unlink(audioPath);
          logger.debug('Cleaned up audio file', { path: audioPath });
        } catch (cleanupError) {
          logger.warn('Failed to cleanup audio file', {
            path: audioPath,
            error: cleanupError.message
          });
        }
      }

      const totalTime = Date.now() - startTime;
      logger.info('Voice chat request completed', {
        userId: req.params.userId,
        totalTime,
        success: res.statusCode === 200
      });
    }
  }
);

/**
 * POST /text-to-speech/:userId
 * Convert text to speech for user
 */
router.post('/text-to-speech/:userId',
  [
    param('userId').notEmpty().trim(),
    body('text').notEmpty().isString().isLength({ max: 1000 }),
    body('voice').optional().isIn(['default', 'male', 'female', 'energetic', 'soothing'])
  ],
  handleValidation,
  async (req, res) => {
    try {
      const { userId } = req.params;
      const { text, voice = 'default' } = req.body;

      logger.info('TTS request', { userId, textLength: text.length, voice });

      // Generate speech
      const audioBuffer = await voiceChatService.textToSpeech(text, userId);

      if (!audioBuffer) {
        return res.status(503).json({
          success: false,
          error: 'Text-to-speech service unavailable'
        });
      }

      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('X-Voice-Profile', voice);
      res.send(audioBuffer);

    } catch (error) {
      logger.error('TTS endpoint error', {
        error: error.message,
        userId: req.params.userId
      });

      res.status(500).json({
        success: false,
        error: 'Text-to-speech failed'
      });
    }
  }
);

/**
 * POST /speech-to-text/:userId
 * Convert speech to text for accessibility
 */
router.post('/speech-to-text/:userId',
  upload.single('audio'),
  [param('userId').notEmpty().trim()],
  handleValidation,
  async (req, res) => {
    let audioPath = null;

    try {
      const { userId } = req.params;

      if (!req.file) {
        return res.status(400).json({
          success: false,
          error: 'No audio file provided'
        });
      }

      audioPath = req.file.path;

      logger.info('STT request', {
        userId,
        fileSize: req.file.size
      });

      // Convert to text
      const text = await voiceChatService.speechToText(audioPath);

      // Update user activity
      await voiceChatService.updateUserActivity(userId, 'voice', text);

      res.json({
        success: true,
        text,
        timestamp: new Date()
      });

    } catch (error) {
      logger.error('STT endpoint error', {
        error: error.message,
        userId: req.params.userId
      });

      res.status(500).json({
        success: false,
        error: 'Speech recognition failed',
        message: error.message
      });

    } finally {
      // Clean up uploaded file
      if (audioPath) {
        await fs.unlink(audioPath).catch(() => {});
      }
    }
  }
);

/**
 * GET /voice/context/:userId
 * Get conversation context for user
 */
router.get('/voice/context/:userId',
  [param('userId').notEmpty().trim()],
  handleValidation,
  async (req, res) => {
    try {
      const { userId } = req.params;

      const stats = voiceChatService.getConversationStats(userId);

      if (!stats) {
        return res.status(404).json({
          success: false,
          error: 'No conversation context found'
        });
      }

      res.json({
        success: true,
        ...stats
      });

    } catch (error) {
      logger.error('Get context error', {
        error: error.message,
        userId: req.params.userId
      });

      res.status(500).json({
        success: false,
        error: 'Failed to get conversation context'
      });
    }
  }
);

/**
 * DELETE /voice/context/:userId
 * Clear conversation context (privacy)
 */
router.delete('/voice/context/:userId',
  [param('userId').notEmpty().trim()],
  handleValidation,
  async (req, res) => {
    try {
      const { userId } = req.params;

      voiceChatService.clearUserContext(userId);

      logger.info('Conversation context cleared', { userId });

      res.json({
        success: true,
        message: 'Conversation context cleared'
      });

    } catch (error) {
      logger.error('Clear context error', {
        error: error.message,
        userId: req.params.userId
      });

      res.status(500).json({
        success: false,
        error: 'Failed to clear context'
      });
    }
  }
);

/**
 * POST /voice/test
 * Test voice service configuration
 */
router.post('/voice/test', async (req, res) => {
  try {
    const testText = "Hello! The voice system is working properly. Have a wonderful day!";

    // Test TTS
    const audioBuffer = await voiceChatService.textToSpeech(testText, 'test-user');

    if (audioBuffer) {
      res.setHeader('Content-Type', 'audio/mpeg');
      res.send(audioBuffer);
    } else {
      res.status(503).json({
        success: false,
        error: 'Voice services not configured',
        message: 'Please configure MorphAI API keys in environment variables'
      });
    }

  } catch (error) {
    logger.error('Voice test error', { error: error.message });

    res.status(500).json({
      success: false,
      error: 'Voice service test failed',
      message: error.message
    });
  }
});

/**
 * Middleware: Clean up old audio files periodically
 */
const cleanupOldAudioFiles = async () => {
  try {
    const uploadDir = path.join(__dirname, '..', 'uploads', 'audio');
    const files = await fs.readdir(uploadDir).catch(() => []);

    const now = Date.now();
    const maxAge = 60 * 60 * 1000; // 1 hour

    for (const file of files) {
      const filePath = path.join(uploadDir, file);
      const stats = await fs.stat(filePath).catch(() => null);

      if (stats && (now - stats.mtime.getTime()) > maxAge) {
        await fs.unlink(filePath).catch(() => {});
        logger.debug('Cleaned up old audio file', { file });
      }
    }
  } catch (error) {
    logger.error('Audio cleanup error', { error: error.message });
  }
};

// Run cleanup every hour
setInterval(cleanupOldAudioFiles, 60 * 60 * 1000);

export default router;