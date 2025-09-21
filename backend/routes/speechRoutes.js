/**
 * Speech-to-Text Routes
 * Universal endpoint for all speech recognition providers
 */

import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs/promises';
import { fileURLToPath } from 'url';
import speechToTextService from '../services/speechToTextService.js';
import logger from '../utils/logger.js';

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
    cb(null, `audio-${uniqueSuffix}${ext}`);
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB max
    files: 1
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      'audio/webm',
      'audio/wav',
      'audio/mp3',
      'audio/mpeg',
      'audio/ogg',
      'audio/flac',
      'audio/m4a',
      'audio/x-m4a',
      'application/octet-stream' // For binary audio data
    ];

    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`Invalid file type: ${file.mimetype}`), false);
    }
  }
});

/**
 * POST /api/speech/transcribe
 * Universal transcription endpoint
 */
router.post('/speech/transcribe', upload.single('audio'), async (req, res) => {
  let audioPath = null;
  const startTime = Date.now();

  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: 'No audio file provided'
      });
    }

    audioPath = req.file.path;
    const {
      provider,
      language = 'en-US',
      speakerLabels = false,
      userId = 'anonymous'
    } = req.body;

    logger.info('Speech transcription request', {
      provider: provider || 'auto',
      fileSize: req.file.size,
      mimeType: req.file.mimetype,
      language,
      userId
    });

    // Transcribe audio
    const result = await speechToTextService.transcribe(audioPath, {
      provider,
      language,
      speakerLabels,
      userId
    });

    // Calculate processing time
    const processingTime = Date.now() - startTime;

    res.json({
      success: true,
      transcript: result.text,
      confidence: result.confidence,
      provider: result.provider,
      words: result.words,
      processing: {
        time: processingTime,
        fileSize: req.file.size
      }
    });

    logger.info('Transcription successful', {
      provider: result.provider,
      confidence: result.confidence,
      processingTime
    });

  } catch (error) {
    logger.error('Transcription error', { error: error.message });

    res.status(500).json({
      success: false,
      error: 'Transcription failed',
      message: error.message,
      details: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });

  } finally {
    // Clean up audio file
    if (audioPath) {
      try {
        await fs.unlink(audioPath);
        logger.debug('Cleaned up audio file', { path: audioPath });
      } catch (err) {
        logger.warn('Failed to delete audio file', { path: audioPath, error: err.message });
      }
    }
  }
});

/**
 * GET /api/speech/providers
 * Get status of all speech providers
 */
router.get('/speech/providers', (req, res) => {
  const status = speechToTextService.getProvidersStatus();
  const missing = speechToTextService.getMissingApiKeys();

  res.json({
    success: true,
    providers: status,
    defaultProvider: speechToTextService.defaultProvider,
    missingKeys: missing,
    instructions: {
      message: 'Add API keys to backend/.env file to enable providers',
      example: 'ASSEMBLYAI_API_KEY=your_key_here'
    }
  });
});

/**
 * POST /api/speech/browser
 * Fallback endpoint using browser's speech recognition
 */
router.post('/speech/browser', express.json(), async (req, res) => {
  try {
    const { transcript, confidence = 0.9, duration, userId = 'anonymous' } = req.body;

    if (!transcript) {
      return res.status(400).json({
        success: false,
        error: 'No transcript provided'
      });
    }

    logger.info('Browser speech recognition', {
      userId,
      duration,
      transcriptLength: transcript.length
    });

    res.json({
      success: true,
      transcript,
      confidence,
      provider: 'browser',
      processing: {
        time: duration || 0
      }
    });

  } catch (error) {
    logger.error('Browser speech error', { error: error.message });

    res.status(500).json({
      success: false,
      error: 'Failed to process browser speech',
      message: error.message
    });
  }
});

/**
 * GET /api/speech/test
 * Test speech configuration and providers
 */
router.get('/speech/test', async (req, res) => {
  try {
    const status = speechToTextService.getProvidersStatus();
    const hasAnyProvider = Object.values(status).some(p => p.enabled);

    // Test with a simple audio file if available
    let testResult = null;
    if (hasAnyProvider) {
      // Could add test audio transcription here
      testResult = {
        provider: speechToTextService.defaultProvider,
        ready: true
      };
    }

    res.json({
      success: true,
      configured: hasAnyProvider,
      message: hasAnyProvider
        ? `Speech-to-text ready with ${speechToTextService.defaultProvider}`
        : 'No speech-to-text provider configured',
      providers: status,
      test: testResult,
      fallback: {
        browser: 'Available as fallback',
        webSpeechAPI: 'Supported in Chrome, Edge, Safari'
      }
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * POST /api/speech/stream
 * Stream audio for real-time transcription
 */
router.post('/speech/stream', upload.none(), async (req, res) => {
  try {
    const { provider, language = 'en-US', userId = 'anonymous' } = req.body;

    // Set up SSE headers
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no'
    });

    // Send initial connection message
    res.write(`data: ${JSON.stringify({
      type: 'connected',
      provider: provider || speechToTextService.defaultProvider
    })}\n\n`);

    // Handle streaming transcription
    // This would connect to real-time APIs of providers
    req.on('data', async (chunk) => {
      try {
        // Process audio chunk
        // Send partial results
        res.write(`data: ${JSON.stringify({
          type: 'partial',
          transcript: 'Processing...'
        })}\n\n`);
      } catch (error) {
        res.write(`data: ${JSON.stringify({
          type: 'error',
          error: error.message
        })}\n\n`);
      }
    });

    req.on('end', () => {
      res.write(`data: ${JSON.stringify({
        type: 'complete'
      })}\n\n`);
      res.end();
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * GET /api/speech/languages
 * Get supported languages for each provider
 */
router.get('/speech/languages', (req, res) => {
  const languages = {
    assemblyai: [
      { code: 'en', name: 'English' },
      { code: 'es', name: 'Spanish' },
      { code: 'fr', name: 'French' },
      { code: 'de', name: 'German' },
      { code: 'it', name: 'Italian' },
      { code: 'pt', name: 'Portuguese' },
      { code: 'nl', name: 'Dutch' },
      { code: 'hi', name: 'Hindi' },
      { code: 'ja', name: 'Japanese' },
      { code: 'zh', name: 'Chinese' },
      { code: 'ko', name: 'Korean' },
      { code: 'pl', name: 'Polish' },
      { code: 'ru', name: 'Russian' },
      { code: 'tr', name: 'Turkish' },
      { code: 'uk', name: 'Ukrainian' },
      { code: 'vi', name: 'Vietnamese' }
    ],
    openai: [
      { code: 'en', name: 'English' },
      { code: 'zh', name: 'Chinese' },
      { code: 'de', name: 'German' },
      { code: 'es', name: 'Spanish' },
      { code: 'ru', name: 'Russian' },
      { code: 'ko', name: 'Korean' },
      { code: 'fr', name: 'French' },
      { code: 'ja', name: 'Japanese' },
      { code: 'pt', name: 'Portuguese' },
      { code: 'tr', name: 'Turkish' },
      { code: 'pl', name: 'Polish' },
      { code: 'ca', name: 'Catalan' },
      { code: 'nl', name: 'Dutch' },
      { code: 'ar', name: 'Arabic' },
      { code: 'sv', name: 'Swedish' },
      { code: 'it', name: 'Italian' },
      { code: 'id', name: 'Indonesian' },
      { code: 'hi', name: 'Hindi' },
      { code: 'fi', name: 'Finnish' },
      { code: 'vi', name: 'Vietnamese' },
      { code: 'he', name: 'Hebrew' },
      { code: 'uk', name: 'Ukrainian' },
      { code: 'el', name: 'Greek' },
      { code: 'ms', name: 'Malay' },
      { code: 'cs', name: 'Czech' },
      { code: 'ro', name: 'Romanian' },
      { code: 'da', name: 'Danish' },
      { code: 'hu', name: 'Hungarian' },
      { code: 'ta', name: 'Tamil' },
      { code: 'no', name: 'Norwegian' },
      { code: 'th', name: 'Thai' }
    ],
    google: [
      { code: 'en-US', name: 'English (US)' },
      { code: 'en-GB', name: 'English (UK)' },
      { code: 'es-ES', name: 'Spanish (Spain)' },
      { code: 'es-MX', name: 'Spanish (Mexico)' },
      { code: 'fr-FR', name: 'French' },
      { code: 'de-DE', name: 'German' },
      { code: 'it-IT', name: 'Italian' },
      { code: 'pt-BR', name: 'Portuguese (Brazil)' },
      { code: 'pt-PT', name: 'Portuguese (Portugal)' },
      { code: 'ru-RU', name: 'Russian' },
      { code: 'ja-JP', name: 'Japanese' },
      { code: 'ko-KR', name: 'Korean' },
      { code: 'zh-CN', name: 'Chinese (Mandarin)' },
      { code: 'hi-IN', name: 'Hindi' },
      { code: 'ar-SA', name: 'Arabic' }
    ],
    browser: [
      { code: 'en-US', name: 'English (US)' },
      { code: 'en-GB', name: 'English (UK)' },
      { code: 'es-ES', name: 'Spanish' },
      { code: 'fr-FR', name: 'French' },
      { code: 'de-DE', name: 'German' },
      { code: 'it-IT', name: 'Italian' },
      { code: 'pt-BR', name: 'Portuguese' },
      { code: 'ru-RU', name: 'Russian' },
      { code: 'ja-JP', name: 'Japanese' },
      { code: 'ko-KR', name: 'Korean' },
      { code: 'zh-CN', name: 'Chinese' }
    ]
  };

  res.json({
    success: true,
    languages,
    default: 'en-US'
  });
});

export default router;