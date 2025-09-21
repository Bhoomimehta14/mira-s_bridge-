/**
 * Real-time Voice Service
 * WebSocket server for real-time voice transcription
 */

import { WebSocketServer } from 'ws';
import assemblyAIService from './assemblyAIService.js';
import logger from '../utils/logger.js';

class RealtimeVoiceService {
  constructor() {
    this.wss = null;
    this.clients = new Map();
    this.sessions = new Map();
  }

  /**
   * Initialize WebSocket server
   */
  initialize(server) {
    this.wss = new WebSocketServer({
      server,
      path: '/ws/voice'
    });

    this.wss.on('connection', (ws, req) => {
      const clientId = this.generateClientId();
      const userId = new URL(req.url, `http://${req.headers.host}`).searchParams.get('userId') || 'default';

      logger.info('WebSocket client connected', { clientId, userId });

      // Store client info
      this.clients.set(clientId, {
        ws,
        userId,
        assemblySession: null,
        isTranscribing: false
      });

      // Handle messages
      ws.on('message', async (message) => {
        await this.handleMessage(clientId, message);
      });

      // Handle close
      ws.on('close', () => {
        this.handleDisconnect(clientId);
      });

      // Handle error
      ws.on('error', (error) => {
        logger.error('WebSocket error', { clientId, error: error.message });
      });

      // Send welcome message
      this.sendToClient(clientId, {
        type: 'connected',
        clientId,
        message: 'Voice assistant connected'
      });
    });

    logger.info('Real-time voice service initialized');
  }

  /**
   * Handle incoming messages
   */
  async handleMessage(clientId, message) {
    const client = this.clients.get(clientId);
    if (!client) return;

    try {
      const data = JSON.parse(message);

      switch (data.type) {
        case 'start_transcription':
          await this.startTranscription(clientId);
          break;

        case 'audio_data':
          await this.processAudioChunk(clientId, data.audio);
          break;

        case 'stop_transcription':
          await this.stopTranscription(clientId);
          break;

        case 'text_message':
          await this.processTextMessage(clientId, data.text);
          break;

        case 'ping':
          this.sendToClient(clientId, { type: 'pong' });
          break;

        default:
          logger.warn('Unknown message type', { type: data.type });
      }
    } catch (error) {
      logger.error('Message handling error', {
        clientId,
        error: error.message
      });

      this.sendToClient(clientId, {
        type: 'error',
        error: error.message
      });
    }
  }

  /**
   * Start real-time transcription
   */
  async startTranscription(clientId) {
    const client = this.clients.get(clientId);
    if (!client) return;

    if (client.isTranscribing) {
      this.sendToClient(clientId, {
        type: 'error',
        error: 'Transcription already in progress'
      });
      return;
    }

    try {
      // Start Assembly AI real-time session
      const session = await assemblyAIService.startRealtimeTranscription(
        // Handle transcripts
        (transcript) => {
          this.sendToClient(clientId, {
            type: transcript.partial ? 'partial_transcript' : 'final_transcript',
            text: transcript.text,
            confidence: transcript.confidence,
            words: transcript.words
          });

          // Process with AI if final
          if (!transcript.partial && transcript.text) {
            this.processWithAI(clientId, transcript.text);
          }
        },
        // Handle errors
        (error) => {
          logger.error('Assembly AI error', {
            clientId,
            error: error.message
          });

          this.sendToClient(clientId, {
            type: 'transcription_error',
            error: error.message
          });
        }
      );

      client.assemblySession = session;
      client.isTranscribing = true;

      this.sendToClient(clientId, {
        type: 'transcription_started',
        message: 'Real-time transcription started'
      });

      logger.info('Transcription started', { clientId });

    } catch (error) {
      logger.error('Failed to start transcription', {
        clientId,
        error: error.message
      });

      this.sendToClient(clientId, {
        type: 'error',
        error: 'Failed to start transcription'
      });
    }
  }

  /**
   * Process audio chunk
   */
  async processAudioChunk(clientId, audioData) {
    const client = this.clients.get(clientId);
    if (!client || !client.assemblySession) return;

    try {
      // Convert base64 to buffer if needed
      const audioBuffer = Buffer.isBuffer(audioData)
        ? audioData
        : Buffer.from(audioData, 'base64');

      // Send to Assembly AI
      client.assemblySession.sendAudio(audioBuffer);

    } catch (error) {
      logger.error('Failed to process audio chunk', {
        clientId,
        error: error.message
      });
    }
  }

  /**
   * Stop transcription
   */
  async stopTranscription(clientId) {
    const client = this.clients.get(clientId);
    if (!client) return;

    if (client.assemblySession) {
      client.assemblySession.close();
      client.assemblySession = null;
    }

    client.isTranscribing = false;

    this.sendToClient(clientId, {
      type: 'transcription_stopped',
      message: 'Transcription stopped'
    });

    logger.info('Transcription stopped', { clientId });
  }

  /**
   * Process text with AI
   */
  async processWithAI(clientId, text) {
    const client = this.clients.get(clientId);
    if (!client) return;

    try {
      // Process with Gemini AI
      let aiResponse = "I understand. How can I help you with that?";

      if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'YOUR_GEMINI_API_KEY_HERE') {
        const geminiResponse = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key=${process.env.GEMINI_API_KEY}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{
                parts: [{
                  text: `You are a helpful assistant for elderly users. Respond kindly and simply to: "${text}"`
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
      }

      this.sendToClient(clientId, {
        type: 'ai_response',
        text: aiResponse
      });

      // Check for alerts
      const alerts = this.checkForAlerts(text);
      if (alerts.length > 0) {
        this.sendToClient(clientId, {
          type: 'alerts',
          alerts
        });
      }

    } catch (error) {
      logger.error('AI processing error', {
        clientId,
        error: error.message
      });

      this.sendToClient(clientId, {
        type: 'ai_error',
        error: 'Failed to process with AI'
      });
    }
  }

  /**
   * Process text message
   */
  async processTextMessage(clientId, text) {
    this.sendToClient(clientId, {
      type: 'text_received',
      text
    });

    // Process with AI
    await this.processWithAI(clientId, text);
  }

  /**
   * Check for alert keywords
   */
  checkForAlerts(text) {
    const alerts = [];
    const lowerText = text.toLowerCase();
    const emergencyWords = process.env.EMERGENCY_KEYWORDS?.split(',') || [
      'help', 'emergency', 'pain', 'hurt', 'fall', 'fallen'
    ];

    for (const word of emergencyWords) {
      if (lowerText.includes(word.trim())) {
        alerts.push({
          keyword: word,
          severity: 'high',
          timestamp: new Date().toISOString()
        });
      }
    }

    return alerts;
  }

  /**
   * Handle client disconnect
   */
  handleDisconnect(clientId) {
    const client = this.clients.get(clientId);
    if (!client) return;

    // Close Assembly AI session if exists
    if (client.assemblySession) {
      client.assemblySession.close();
    }

    // Remove client
    this.clients.delete(clientId);

    logger.info('Client disconnected', { clientId });
  }

  /**
   * Send message to client
   */
  sendToClient(clientId, data) {
    const client = this.clients.get(clientId);
    if (!client || client.ws.readyState !== 1) return;

    try {
      client.ws.send(JSON.stringify(data));
    } catch (error) {
      logger.error('Failed to send to client', {
        clientId,
        error: error.message
      });
    }
  }

  /**
   * Broadcast to all clients
   */
  broadcast(data) {
    for (const [clientId, client] of this.clients) {
      this.sendToClient(clientId, data);
    }
  }

  /**
   * Generate unique client ID
   */
  generateClientId() {
    return `client-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Get connected clients count
   */
  getClientCount() {
    return this.clients.size;
  }

  /**
   * Get active sessions count
   */
  getActiveSessionCount() {
    let count = 0;
    for (const client of this.clients.values()) {
      if (client.isTranscribing) count++;
    }
    return count;
  }
}

// Export singleton instance
const realtimeVoiceService = new RealtimeVoiceService();
export default realtimeVoiceService;