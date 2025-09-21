/**
 * Assembly AI Speech-to-Text Service
 * Provides accurate transcription for elderly voice interactions
 */

import fetch from 'node-fetch';
import fs from 'fs/promises';
import { createReadStream } from 'fs';
import WebSocket from 'ws';
import logger from '../utils/logger.js';

class AssemblyAIService {
  constructor() {
    this.apiKey = process.env.ASSEMBLYAI_API_KEY;
    this.baseUrl = 'https://api.assemblyai.com/v2';
    this.realtimeUrl = 'wss://api.assemblyai.com/v2/realtime/ws';

    // Configuration for elderly-optimized transcription
    this.transcriptionConfig = {
      acoustic_model: 'assemblyai_default',
      language_code: 'en_us',
      punctuate: true,
      format_text: true,
      disfluencies: false, // Remove "um", "uh" etc.
      profanity_filter: false,
      redact_pii: false,
      speaker_labels: false,
      custom_spelling: this.getCustomSpellings(),
      boost_param: 'high', // Boost accuracy for elderly speech
    };

    this.validateConfiguration();
  }

  /**
   * Validate API configuration
   */
  validateConfiguration() {
    if (!this.apiKey || this.apiKey === 'YOUR_ASSEMBLYAI_API_KEY') {
      logger.warn('Assembly AI API key not configured');
      return false;
    }
    logger.info('Assembly AI service initialized');
    return true;
  }

  /**
   * Upload audio file to Assembly AI
   */
  async uploadAudio(audioPath) {
    try {
      const fileStream = createReadStream(audioPath);
      const stats = await fs.stat(audioPath);

      const response = await fetch(`${this.baseUrl}/upload`, {
        method: 'POST',
        headers: {
          'authorization': this.apiKey,
          'content-type': 'application/octet-stream',
          'content-length': stats.size
        },
        body: fileStream
      });

      if (!response.ok) {
        throw new Error(`Upload failed: ${response.status}`);
      }

      const data = await response.json();
      logger.info('Audio uploaded to Assembly AI', {
        uploadUrl: data.upload_url,
        size: stats.size
      });

      return data.upload_url;

    } catch (error) {
      logger.error('Failed to upload audio', { error: error.message });
      throw error;
    }
  }

  /**
   * Transcribe audio file
   */
  async transcribeAudio(audioPath, options = {}) {
    if (!this.validateConfiguration()) {
      throw new Error('Assembly AI not configured');
    }

    try {
      // Step 1: Upload audio
      const audioUrl = await this.uploadAudio(audioPath);

      // Step 2: Request transcription
      const transcriptResponse = await fetch(`${this.baseUrl}/transcript`, {
        method: 'POST',
        headers: {
          'authorization': this.apiKey,
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          audio_url: audioUrl,
          ...this.transcriptionConfig,
          ...options,
          // Elderly-specific enhancements
          auto_highlights: true,
          content_safety: true,
          iab_categories: false,
          sentiment_analysis: true,
          entity_detection: true,
          summarization: false,
          auto_chapters: false
        })
      });

      if (!transcriptResponse.ok) {
        throw new Error(`Transcription request failed: ${transcriptResponse.status}`);
      }

      const transcript = await transcriptResponse.json();
      logger.info('Transcription started', { transcriptId: transcript.id });

      // Step 3: Poll for completion
      const result = await this.pollTranscriptionResult(transcript.id);

      return result;

    } catch (error) {
      logger.error('Transcription failed', { error: error.message });
      throw error;
    }
  }

  /**
   * Poll for transcription completion
   */
  async pollTranscriptionResult(transcriptId, maxAttempts = 60) {
    const pollInterval = 1000; // 1 second

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        const response = await fetch(`${this.baseUrl}/transcript/${transcriptId}`, {
          method: 'GET',
          headers: {
            'authorization': this.apiKey
          }
        });

        if (!response.ok) {
          throw new Error(`Failed to get transcript: ${response.status}`);
        }

        const transcript = await response.json();

        if (transcript.status === 'completed') {
          logger.info('Transcription completed', {
            id: transcriptId,
            confidence: transcript.confidence,
            duration: transcript.audio_duration
          });

          return {
            text: transcript.text,
            confidence: transcript.confidence,
            words: transcript.words,
            entities: transcript.entities,
            sentiment: transcript.sentiment_analysis_results,
            highlights: transcript.auto_highlights_result
          };
        } else if (transcript.status === 'error') {
          throw new Error(`Transcription error: ${transcript.error}`);
        }

        // Wait before next attempt
        await new Promise(resolve => setTimeout(resolve, pollInterval));

      } catch (error) {
        logger.error('Polling error', {
          attempt,
          error: error.message
        });

        if (attempt === maxAttempts - 1) {
          throw error;
        }
      }
    }

    throw new Error('Transcription timeout');
  }

  /**
   * Real-time transcription using WebSocket
   */
  async startRealtimeTranscription(onTranscript, onError) {
    if (!this.validateConfiguration()) {
      throw new Error('Assembly AI not configured');
    }

    return new Promise((resolve, reject) => {
      // Create WebSocket connection
      const ws = new WebSocket(this.realtimeUrl, {
        headers: {
          'authorization': this.apiKey
        }
      });

      // Connection opened
      ws.on('open', () => {
        logger.info('Assembly AI realtime connection opened');

        // Send configuration
        ws.send(JSON.stringify({
          sample_rate: 16000,
          word_boost: this.getWordBoost(),
          encoding: 'pcm_s16le'
        }));

        resolve({
          ws,
          sendAudio: (audioData) => {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({
                audio_data: audioData.toString('base64')
              }));
            }
          },
          close: () => {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ terminate_session: true }));
              ws.close();
            }
          }
        });
      });

      // Handle messages
      ws.on('message', (data) => {
        try {
          const message = JSON.parse(data);

          if (message.message_type === 'SessionBegins') {
            logger.info('Realtime session started', {
              sessionId: message.session_id
            });
          } else if (message.message_type === 'PartialTranscript') {
            // Partial results for live feedback
            onTranscript({
              text: message.text,
              confidence: message.confidence,
              partial: true
            });
          } else if (message.message_type === 'FinalTranscript') {
            // Final results
            onTranscript({
              text: message.text,
              confidence: message.confidence,
              partial: false,
              words: message.words
            });
          } else if (message.message_type === 'SessionTerminated') {
            logger.info('Realtime session terminated');
            ws.close();
          }
        } catch (error) {
          logger.error('Error processing message', { error: error.message });
        }
      });

      // Handle errors
      ws.on('error', (error) => {
        logger.error('WebSocket error', { error: error.message });
        onError(error);
        reject(error);
      });

      // Handle close
      ws.on('close', (code, reason) => {
        logger.info('WebSocket closed', { code, reason });
      });
    });
  }

  /**
   * Get custom spellings for medical terms
   */
  getCustomSpellings() {
    return [
      { from: ['tylenol'], to: 'Tylenol' },
      { from: ['advil'], to: 'Advil' },
      { from: ['insulin'], to: 'insulin' },
      { from: ['metformin'], to: 'Metformin' },
      { from: ['lisinopril'], to: 'Lisinopril' },
      { from: ['atorvastatin'], to: 'Atorvastatin' }
    ];
  }

  /**
   * Get word boost for elderly-relevant terms
   */
  getWordBoost() {
    return [
      'medication', 'medicine', 'pills', 'prescription',
      'doctor', 'appointment', 'nurse', 'hospital',
      'help', 'emergency', 'pain', 'fall', 'dizzy',
      'breakfast', 'lunch', 'dinner', 'water',
      'family', 'grandson', 'granddaughter', 'daughter', 'son',
      'reminder', 'time', 'today', 'tomorrow'
    ];
  }

  /**
   * Process elderly speech with enhanced accuracy
   */
  async transcribeElderlyAudio(audioPath, userId) {
    try {
      // Add elderly-specific processing
      const options = {
        boost_param: 'high',
        speech_threshold: 0.3, // Lower threshold for quieter speech
        word_boost: this.getWordBoost(),
        custom_vocabulary: await this.getUserVocabulary(userId)
      };

      const result = await this.transcribeAudio(audioPath, options);

      // Post-process for clarity
      result.text = this.postProcessTranscript(result.text);

      // Check for important keywords
      const alerts = this.checkForAlerts(result.text);
      if (alerts.length > 0) {
        result.alerts = alerts;
      }

      return result;

    } catch (error) {
      logger.error('Elderly transcription failed', {
        error: error.message,
        userId
      });
      throw error;
    }
  }

  /**
   * Post-process transcript for clarity
   */
  postProcessTranscript(text) {
    // Fix common mishearings
    let processed = text;

    const corrections = {
      'i need my': "I need my",
      'can you': "Can you",
      'please': "please",
      'thank you': "thank you",
      'good morning': "Good morning",
      'good afternoon': "Good afternoon",
      'good evening': "Good evening"
    };

    for (const [wrong, right] of Object.entries(corrections)) {
      const regex = new RegExp(wrong, 'gi');
      processed = processed.replace(regex, right);
    }

    // Ensure proper sentence capitalization
    processed = processed.replace(/(^\w|\.\s+\w)/g, letter => letter.toUpperCase());

    return processed;
  }

  /**
   * Check for alert keywords
   */
  checkForAlerts(text) {
    const alerts = [];
    const lowerText = text.toLowerCase();

    const emergencyWords = {
      'help': 'high',
      'emergency': 'critical',
      'fall': 'critical',
      'fallen': 'critical',
      'pain': 'high',
      'hurt': 'high',
      'dizzy': 'medium',
      'confused': 'medium',
      'lost': 'high',
      'scared': 'medium'
    };

    for (const [word, severity] of Object.entries(emergencyWords)) {
      if (lowerText.includes(word)) {
        alerts.push({
          keyword: word,
          severity,
          position: lowerText.indexOf(word)
        });
      }
    }

    return alerts;
  }

  /**
   * Get user-specific vocabulary
   */
  async getUserVocabulary(userId) {
    // Would fetch from database in production
    return [
      // Family names
      'John', 'Mary', 'Susan', 'Robert',
      // Locations
      'kitchen', 'bedroom', 'bathroom', 'living room',
      // Activities
      'television', 'reading', 'walking', 'sleeping'
    ];
  }

  /**
   * Batch transcribe multiple audio files
   */
  async batchTranscribe(audioPaths) {
    const results = [];

    for (const path of audioPaths) {
      try {
        const result = await this.transcribeAudio(path);
        results.push({
          success: true,
          path,
          transcript: result
        });
      } catch (error) {
        results.push({
          success: false,
          path,
          error: error.message
        });
      }
    }

    return results;
  }

  /**
   * Get transcription history
   */
  async getTranscriptionHistory(limit = 10) {
    try {
      const response = await fetch(`${this.baseUrl}/transcript?limit=${limit}`, {
        method: 'GET',
        headers: {
          'authorization': this.apiKey
        }
      });

      if (!response.ok) {
        throw new Error(`Failed to get history: ${response.status}`);
      }

      const data = await response.json();
      return data.transcripts;

    } catch (error) {
      logger.error('Failed to get history', { error: error.message });
      return [];
    }
  }
}

// Export singleton instance
const assemblyAIService = new AssemblyAIService();
export default assemblyAIService;