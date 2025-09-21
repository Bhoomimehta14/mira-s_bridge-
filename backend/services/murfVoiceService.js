/**
 * Murf AI Voice Service
 * Handles voice synthesis using Murf AI for elderly-friendly voice output
 */

import fetch from 'node-fetch';
import fs from 'fs/promises';
import { createReadStream } from 'fs';
import FormData from 'form-data';
import logger from '../utils/logger.js';

class MurfVoiceService {
  constructor() {
    this.apiKey = process.env.MURFAI_API_KEY;
    this.baseUrl = process.env.MURFAI_BASE_URL || 'https://api.murf.ai/v1';

    // Murf AI voice profiles for elderly users
    this.voiceProfiles = {
      'default': 'en-US-julia', // Warm female voice
      'female-soft': 'en-US-julia',
      'female-warm': 'en-US-michelle',
      'male-calm': 'en-US-ken',
      'male-friendly': 'en-US-charles',
      'female-clear': 'en-US-natalie'
    };

    this.validateConfiguration();
  }

  /**
   * Validate service configuration
   */
  validateConfiguration() {
    if (!this.apiKey || this.apiKey === 'YOUR_MURFAI_API_KEY_HERE') {
      logger.warn('Murf AI API key not configured - voice features will be limited');
      return false;
    }
    logger.info('Murf AI voice service initialized with key');
    return true;
  }

  /**
   * Convert text to speech using Murf AI
   */
  async textToSpeech(text, options = {}) {
    if (!this.validateConfiguration()) {
      throw new Error('Murf AI not configured');
    }

    try {
      const {
        voice = 'default',
        speed = 0.9,  // Slightly slower for elderly
        pitch = 0,
        emphasis = 'moderate',
        format = 'MP3'
      } = options;

      const voiceId = this.voiceProfiles[voice] || this.voiceProfiles.default;

      // Murf AI TTS API request
      const response = await fetch(`${this.baseUrl}/speech/generate`, {
        method: 'POST',
        headers: {
          'api-key': this.apiKey,
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          voiceId: voiceId,
          text: text,
          format: format,
          speechRate: speed,
          pitch: pitch,
          emphasis: emphasis,
          audioConfig: {
            sampleRate: 44100,
            bitrate: 128000,
            encoding: 'MP3'
          },
          pronunciations: [], // Can add custom pronunciations
          ssml: false // Use plain text for simplicity
        })
      });

      if (!response.ok) {
        const error = await response.text();
        throw new Error(`Murf AI TTS error: ${response.status} - ${error}`);
      }

      const data = await response.json();

      // Murf AI returns audio URL or base64
      let audioBuffer;

      if (data.audioUrl) {
        // Download audio from URL
        const audioResponse = await fetch(data.audioUrl);
        const arrayBuffer = await audioResponse.arrayBuffer();
        audioBuffer = Buffer.from(arrayBuffer);
      } else if (data.audioContent) {
        // Base64 encoded audio
        audioBuffer = Buffer.from(data.audioContent, 'base64');
      } else {
        throw new Error('No audio data received from Murf AI');
      }

      logger.info('Murf AI TTS successful', {
        textLength: text.length,
        voice: voiceId,
        audioSize: audioBuffer.length
      });

      return audioBuffer;

    } catch (error) {
      logger.error('Murf AI TTS error', { error: error.message });
      throw error;
    }
  }

  /**
   * Get available voices from Murf AI
   */
  async getAvailableVoices() {
    if (!this.validateConfiguration()) {
      return [];
    }

    try {
      const response = await fetch(`${this.baseUrl}/voices`, {
        method: 'GET',
        headers: {
          'api-key': this.apiKey,
          'Accept': 'application/json'
        }
      });

      if (!response.ok) {
        throw new Error(`Failed to get voices: ${response.status}`);
      }

      const data = await response.json();

      // Filter for elderly-friendly voices
      const elderlyFriendlyVoices = data.voices.filter(voice => {
        return voice.language.startsWith('en') &&
               (voice.style === 'conversational' ||
                voice.style === 'narration' ||
                voice.style === 'promo');
      });

      return elderlyFriendlyVoices;

    } catch (error) {
      logger.error('Failed to get Murf AI voices', { error: error.message });
      return [];
    }
  }

  /**
   * Process voice with custom settings for elderly users
   */
  async generateElderlyFriendlyVoice(text, userId) {
    // Add pauses for clarity
    const processedText = this.addPausesForClarity(text);

    // Get user preferences (could be stored in database)
    const userPreferences = await this.getUserVoicePreferences(userId);

    const options = {
      voice: userPreferences.voice || 'female-soft',
      speed: userPreferences.speed || 0.85, // Even slower for elderly
      pitch: userPreferences.pitch || 0,
      emphasis: 'strong', // Clear pronunciation
      format: 'MP3'
    };

    return this.textToSpeech(processedText, options);
  }

  /**
   * Add strategic pauses to text for better comprehension
   */
  addPausesForClarity(text) {
    // Add pauses after punctuation
    let processed = text
      .replace(/\./g, '. <break time="0.5s"/>')
      .replace(/,/g, ', <break time="0.3s"/>')
      .replace(/\?/g, '? <break time="0.5s"/>')
      .replace(/!/g, '! <break time="0.5s"/>');

    // Add emphasis to important words
    const importantWords = ['medicine', 'medication', 'appointment', 'doctor', 'emergency'];
    importantWords.forEach(word => {
      const regex = new RegExp(`\\b${word}\\b`, 'gi');
      processed = processed.replace(regex, `<emphasis level="strong">${word}</emphasis>`);
    });

    return processed;
  }

  /**
   * Get user voice preferences
   */
  async getUserVoicePreferences(userId) {
    // This would typically fetch from database
    // For now, return defaults
    return {
      voice: 'female-soft',
      speed: 0.85,
      pitch: 0,
      volume: 1.0
    };
  }

  /**
   * Create audio preview for testing
   */
  async createVoicePreview(voiceId, sampleText = null) {
    const text = sampleText || "Hello! This is how I will sound when talking to you. Is this voice clear and comfortable for you?";

    try {
      const audioBuffer = await this.textToSpeech(text, {
        voice: voiceId,
        speed: 0.9,
        pitch: 0,
        emphasis: 'moderate'
      });

      return audioBuffer;

    } catch (error) {
      logger.error('Failed to create voice preview', { error: error.message });
      throw error;
    }
  }

  /**
   * Batch convert multiple texts to speech
   */
  async batchTextToSpeech(texts, options = {}) {
    const results = [];

    for (const text of texts) {
      try {
        const audio = await this.textToSpeech(text, options);
        results.push({
          success: true,
          text,
          audio
        });
      } catch (error) {
        results.push({
          success: false,
          text,
          error: error.message
        });
      }
    }

    return results;
  }

  /**
   * Generate reminder audio messages
   */
  async generateReminderAudio(reminderText, userName = 'there') {
    const templates = [
      `Hello ${userName}, this is your reminder to ${reminderText}.`,
      `Hi ${userName}, just reminding you to ${reminderText}.`,
      `${userName}, it's time to ${reminderText}.`,
      `Don't forget, ${userName}, you need to ${reminderText}.`
    ];

    // Select a random template
    const template = templates[Math.floor(Math.random() * templates.length)];

    return this.generateElderlyFriendlyVoice(template, userName);
  }

  /**
   * Emergency message generation with high priority
   */
  async generateEmergencyAudio(message) {
    // Use clear, urgent voice settings
    const options = {
      voice: 'female-clear',
      speed: 0.95, // Slightly faster for urgency
      pitch: 0.5,  // Slightly higher pitch
      emphasis: 'strong',
      format: 'MP3'
    };

    const urgentMessage = `Attention! This is important. ${message}. Please respond or press the help button if you need assistance.`;

    return this.textToSpeech(urgentMessage, options);
  }
}

// Export singleton instance
const murfVoiceService = new MurfVoiceService();
export default murfVoiceService;