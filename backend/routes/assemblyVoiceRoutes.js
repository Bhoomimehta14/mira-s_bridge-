/**
 * Assembly AI Voice Routes
 * Simplified voice assistant endpoints using Assembly AI
 */

import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs/promises';
import { fileURLToPath } from 'url';
import assemblyAIService from '../services/assemblyAIService.js';
import logger from '../utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = express.Router();

// Configure multer for audio uploads
const storage = multer.diskStorage({
  destination: async (req, file, cb) => {
    const uploadDir = path.join(__dirname, '..', 'uploads', 'voice');
    await fs.mkdir(uploadDir, { recursive: true });
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1E9)}`;
    cb(null, `voice-${uniqueSuffix}${path.extname(file.originalname) || '.webm'}`);
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 25 * 1024 * 1024, // 25MB max for audio files
    files: 1
  }
});

/**
 * POST /api/assembly/transcribe
 * Transcribe audio using Assembly AI
 */
router.post('/assembly/transcribe', upload.single('audio'), async (req, res) => {
  let audioPath = null;

  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: 'No audio file provided'
      });
    }

    audioPath = req.file.path;
    const { userId = 'default' } = req.body;

    logger.info('Assembly AI transcription request', {
      fileSize: req.file.size,
      mimeType: req.file.mimetype,
      userId
    });

    // Transcribe with Assembly AI
    const result = await assemblyAIService.transcribeElderlyAudio(audioPath, userId);

    // Process with Gemini AI for response
    let aiResponse = "I understand. How can I help you with that?";

    if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'YOUR_GEMINI_API_KEY_HERE') {
      try {
        const geminiResponse = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key=${process.env.GEMINI_API_KEY}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{
                parts: [{
                  text: `You are a helpful assistant for elderly users. Respond kindly and simply to: "${result.text}"`
                }]
              }],
              generationConfig: {
                temperature: 0.7,
                maxOutputTokens: 150
              }
            })
          }
        );

        if (geminiResponse.ok) {
          const data = await geminiResponse.json();
          aiResponse = data.candidates[0]?.content?.parts[0]?.text || aiResponse;
        }
      } catch (error) {
        logger.error('Gemini API error', { error: error.message });
      }
    }

    res.json({
      success: true,
      transcript: result.text,
      confidence: result.confidence,
      aiResponse: aiResponse,
      alerts: result.alerts || [],
      processing: {
        transcriptionTime: result.processingTime,
        totalTime: Date.now() - req.startTime
      }
    });

  } catch (error) {
    logger.error('Transcription error', { error: error.message });

    res.status(500).json({
      success: false,
      error: 'Transcription failed',
      message: error.message,
      fallbackResponse: "I'm having trouble understanding. Could you please try again?"
    });

  } finally {
    // Clean up audio file
    if (audioPath) {
      try {
        await fs.unlink(audioPath);
      } catch (err) {
        logger.warn('Failed to delete audio file', { path: audioPath });
      }
    }
  }
});

/**
 * GET /api/assembly/test
 * Test Assembly AI configuration
 */
router.get('/assembly/test', async (req, res) => {
  try {
    const isConfigured = assemblyAIService.validateConfiguration();

    res.json({
      success: true,
      configured: isConfigured,
      message: isConfigured
        ? 'Assembly AI is configured and ready'
        : 'Assembly AI API key not configured. Add ASSEMBLYAI_API_KEY to .env file',
      instructions: isConfigured ? null : {
        step1: 'Sign up at https://www.assemblyai.com',
        step2: 'Get your API key from the dashboard',
        step3: 'Add to backend/.env: ASSEMBLYAI_API_KEY=your_key_here',
        step4: 'Restart the backend server'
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
 * POST /api/assembly/realtime/start
 * Start real-time transcription session
 */
router.post('/assembly/realtime/start', async (req, res) => {
  try {
    const { userId = 'default' } = req.body;

    // Create WebSocket connection for real-time transcription
    const session = await assemblyAIService.startRealtimeTranscription(
      (transcript) => {
        // This would be sent via WebSocket to client
        logger.info('Real-time transcript', {
          text: transcript.text,
          partial: transcript.partial,
          userId
        });
      },
      (error) => {
        logger.error('Real-time error', { error: error.message });
      }
    );

    res.json({
      success: true,
      sessionId: session.ws._socket.remoteAddress,
      message: 'Real-time session started'
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to start real-time session',
      message: error.message
    });
  }
});

export default router;