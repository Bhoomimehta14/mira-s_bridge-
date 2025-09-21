/**
 * Voice Chat Service
 * Handles voice-to-voice communication with elderly users
 * Integrates MorphAI for STT/TTS and Gemini for conversation
 */

import fetch from 'node-fetch';
import fs from 'fs/promises';
import path from 'path';
import { createReadStream } from 'fs';
import FormData from 'form-data';
import logger from '../utils/logger.js';
import murfVoiceService from './murfVoiceService.js';
import assemblyAIService from './assemblyAIService.js';

class VoiceChatService {
  constructor() {
    this.murfAiApiKey = process.env.MURFAI_API_KEY;
    this.geminiApiKey = process.env.GEMINI_API_KEY;
    this.murfAiBaseUrl = process.env.MURFAI_BASE_URL || 'https://api.murf.ai/v1';
    this.geminiBaseUrl = 'https://generativelanguage.googleapis.com/v1beta';

    // Voice preferences for elderly users
    this.voiceProfiles = {
      default: 'female-soft',
      male: 'male-calm',
      female: 'female-warm',
      energetic: 'female-energetic',
      soothing: 'female-soothing'
    };

    // Conversation context management
    this.userContexts = new Map();
    this.contextTimeout = 30 * 60 * 1000; // 30 minutes

    this.validateConfiguration();
  }

  /**
   * Validate service configuration
   */
  validateConfiguration() {
    if (!this.murfAiApiKey || this.murfAiApiKey === 'YOUR_MURFAI_API_KEY_HERE') {
      logger.warn('Murf AI API key not configured - voice features will be disabled');
    }
    if (!this.geminiApiKey || this.geminiApiKey === 'YOUR_GEMINI_API_KEY_HERE') {
      logger.warn('Gemini API key not configured - using fallback responses');
    }
  }

  /**
   * Main voice chat handler
   */
  async processVoiceChat(audioPath, userId, metadata = {}) {
    const startTime = Date.now();

    try {
      logger.info('Processing voice chat', { userId, audioPath });

      // Get or create user context
      const context = this.getUserContext(userId);

      // Step 1: Speech to Text
      const userText = await this.speechToText(audioPath);
      logger.info('STT completed', { userId, text: userText });

      // Update user activity (important for elderly monitoring)
      await this.updateUserActivity(userId, 'voice', userText);

      // Step 2: Check for emergency keywords
      const emergencyCheck = this.checkForEmergency(userText);
      if (emergencyCheck.isEmergency) {
        await this.handleEmergency(userId, userText, emergencyCheck);
      }

      // Step 3: Generate AI response
      const aiResponse = await this.generateResponse(userText, context, userId);
      logger.info('AI response generated', { userId, response: aiResponse.substring(0, 100) });

      // Step 4: Text to Speech
      const audioBuffer = await this.textToSpeech(aiResponse, userId);

      // Update context
      this.updateUserContext(userId, userText, aiResponse);

      // Log conversation for analysis
      await this.logConversation(userId, userText, aiResponse, metadata);

      const processingTime = Date.now() - startTime;
      logger.info('Voice chat processed successfully', {
        userId,
        processingTime,
        textLength: userText.length,
        responseLength: aiResponse.length
      });

      return {
        success: true,
        userText,
        aiResponse,
        audioBuffer,
        processingTime,
        context: {
          conversationId: context.conversationId,
          messageCount: context.messages.length
        }
      };

    } catch (error) {
      logger.error('Voice chat processing error', {
        userId,
        error: error.message,
        stack: error.stack
      });

      // Return fallback audio response
      const fallbackText = "I'm having trouble understanding right now. Please try again or press the help button if you need assistance.";
      const fallbackAudio = await this.textToSpeech(fallbackText, userId).catch(() => null);

      return {
        success: false,
        error: error.message,
        userText: null,
        aiResponse: fallbackText,
        audioBuffer: fallbackAudio,
        processingTime: Date.now() - startTime
      };
    }
  }

  /**
   * Convert speech to text using Assembly AI
   */
  async speechToText(audioPath) {
    try {
      // Use Assembly AI for accurate transcription
      const result = await assemblyAIService.transcribeElderlyAudio(audioPath, 'default-user');

      if (!result || !result.text) {
        throw new Error('Could not understand speech');
      }

      // Check for emergency alerts
      if (result.alerts && result.alerts.length > 0) {
        logger.warn('Emergency keywords detected in speech', {
          alerts: result.alerts,
          text: result.text
        });
      }

      logger.info('Speech transcribed successfully', {
        text: result.text,
        confidence: result.confidence
      });

      return result.text;

    } catch (error) {
      logger.error('STT error', { error: error.message });
      throw error;
    }
  }

  /**
   * Generate AI response using Gemini
   */
  async generateResponse(userText, context, userId) {
    // Check for simple commands first
    const commandResponse = this.handleSimpleCommands(userText);
    if (commandResponse) {
      return commandResponse;
    }

    if (!this.geminiApiKey) {
      return this.getFallbackResponse(userText);
    }

    try {
      // Build conversation context
      const systemPrompt = this.buildSystemPrompt(userId);
      const conversationHistory = this.formatConversationHistory(context);

      const response = await fetch(
        `${this.geminiBaseUrl}/models/gemini-pro:generateContent?key=${this.geminiApiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                parts: [{
                  text: `${systemPrompt}\n\n${conversationHistory}\n\nUser: ${userText}\n\nAssistant:`
                }]
              }
            ],
            generationConfig: {
              temperature: 0.7,
              topK: 40,
              topP: 0.95,
              maxOutputTokens: 200, // Keep responses concise for elderly
              stopSequences: ["\n\n"]
            },
            safetySettings: [
              {
                category: "HARM_CATEGORY_DANGEROUS_CONTENT",
                threshold: "BLOCK_MEDIUM_AND_ABOVE"
              }
            ]
          }),
          timeout: 15000
        }
      );

      if (!response.ok) {
        throw new Error(`Gemini API error: ${response.status}`);
      }

      const data = await response.json();
      const aiText = data.candidates[0]?.content?.parts[0]?.text || this.getFallbackResponse(userText);

      // Post-process response for elderly users
      return this.postProcessResponse(aiText);

    } catch (error) {
      logger.error('Gemini API error', { error: error.message, userId });
      return this.getFallbackResponse(userText);
    }
  }

  /**
   * Convert text to speech using Murf AI
   */
  async textToSpeech(text, userId) {
    try {
      // Use Murf AI voice service
      const audioBuffer = await murfVoiceService.generateElderlyFriendlyVoice(text, userId);
      return audioBuffer;

    } catch (error) {
      logger.error('TTS error', { error: error.message, userId });
      throw error;
    }
  }

  /**
   * Build system prompt for elderly care context
   */
  buildSystemPrompt(userId) {
    return `You are a friendly, patient AI assistant helping an elderly person.

IMPORTANT GUIDELINES:
- Speak clearly and simply, using short sentences
- Be warm, encouraging, and patient
- Repeat important information if needed
- Ask if they need clarification
- Show genuine care and empathy
- If they seem confused, gently guide them
- Respond to health concerns with care but suggest contacting family/doctor for serious issues
- Keep responses brief (2-3 sentences max)
- Use a conversational, friendly tone
- Acknowledge their feelings and experiences

CONTEXT: You're speaking with an elderly user who may have:
- Hearing or cognitive challenges
- Need for medication reminders
- Interest in staying connected with family
- Desire for companionship and conversation

Always prioritize their safety and wellbeing.`;
  }

  /**
   * Check for emergency keywords in speech
   */
  checkForEmergency(text) {
    const emergencyKeywords = [
      'help', 'emergency', 'pain', 'hurt', 'fall', 'fallen',
      'cant breathe', 'chest pain', 'dizzy', 'confused',
      'scared', 'alone', 'stuck', 'bleeding', 'sick'
    ];

    const lowerText = text.toLowerCase();
    const detectedKeywords = emergencyKeywords.filter(keyword =>
      lowerText.includes(keyword)
    );

    if (detectedKeywords.length > 0) {
      // Determine severity
      const criticalKeywords = ['fall', 'fallen', 'cant breathe', 'chest pain', 'bleeding'];
      const isCritical = detectedKeywords.some(k => criticalKeywords.includes(k));

      return {
        isEmergency: true,
        keywords: detectedKeywords,
        severity: isCritical ? 'critical' : 'high',
        suggestedAction: isCritical ? 'immediate_contact' : 'check_in'
      };
    }

    return { isEmergency: false };
  }

  /**
   * Handle emergency situations
   */
  async handleEmergency(userId, userText, emergencyCheck) {
    logger.warn('Emergency detected in voice chat', {
      userId,
      keywords: emergencyCheck.keywords,
      severity: emergencyCheck.severity
    });

    try {
      // Create emergency alert
      const user = await User.findOne({ userId });
      if (!user) {
        logger.error('User not found for emergency', { userId });
        return;
      }

      const alertLog = new AlertLog({
        userId: user.userId,
        userName: user.name,
        alertType: 'emergency',
        severity: emergencyCheck.severity,
        triggerReason: `Emergency keywords detected in voice: ${emergencyCheck.keywords.join(', ')}`,
        metadata: {
          voiceTranscript: userText,
          detectedKeywords: emergencyCheck.keywords,
          timestamp: new Date()
        }
      });

      await alertLog.save();

      // Send immediate notifications if critical
      if (emergencyCheck.severity === 'critical') {
        const notificationService = await import('./notificationService.js');
        await notificationService.default.sendAlert({
          user: user.toObject(),
          alert: {
            type: 'emergency',
            severity: 'critical',
            message: `URGENT: ${user.name} may need immediate help. They said: "${userText}"`,
            metadata: emergencyCheck
          },
          channels: ['email', 'sms', 'webhook']
        });
      }

    } catch (error) {
      logger.error('Failed to handle emergency', { error: error.message, userId });
    }
  }

  /**
   * Update user activity for monitoring
   */
  async updateUserActivity(userId, activityType, details) {
    try {
      const user = await User.findOne({ userId });
      if (user) {
        await user.updateActivity(activityType, details.substring(0, 200));
      }
    } catch (error) {
      logger.error('Failed to update user activity', { error: error.message, userId });
    }
  }

  /**
   * Handle simple voice commands
   */
  handleSimpleCommands(text) {
    const lowerText = text.toLowerCase().trim();

    const commands = {
      'what time is it': () => {
        const now = new Date();
        const time = now.toLocaleTimeString('en-US', {
          hour: 'numeric',
          minute: 'numeric',
          hour12: true
        });
        return `The time is ${time}.`;
      },
      'what day is it': () => {
        const now = new Date();
        const day = now.toLocaleDateString('en-US', {
          weekday: 'long',
          month: 'long',
          day: 'numeric'
        });
        return `Today is ${day}.`;
      },
      'how are you': () => {
        return "I'm doing well, thank you for asking! How are you feeling today?";
      },
      'thank you': () => {
        return "You're very welcome! Is there anything else I can help you with?";
      },
      'goodbye': () => {
        return "Goodbye! Take care and have a wonderful day. I'm here whenever you need me.";
      }
    };

    // Check for exact matches
    for (const [command, response] of Object.entries(commands)) {
      if (lowerText.includes(command)) {
        return response();
      }
    }

    return null;
  }

  /**
   * Get fallback response when APIs are unavailable
   */
  getFallbackResponse(userText) {
    const responses = [
      "I understand. How else can I help you today?",
      "That's interesting. Please tell me more.",
      "I'm here to help. What would you like to talk about?",
      "I see. Is there anything specific you'd like assistance with?",
      "Thank you for sharing that with me. How are you feeling?"
    ];

    // Use consistent response based on text hash for predictability
    const index = Math.abs(userText.split('').reduce((a, b) => a + b.charCodeAt(0), 0)) % responses.length;
    return responses[index];
  }

  /**
   * Clean up speech transcript
   */
  cleanTranscript(transcript) {
    return transcript
      .trim()
      .replace(/\s+/g, ' ') // Multiple spaces to single
      .replace(/[^\w\s.,!?'-]/g, '') // Remove special characters
      .replace(/^\W+|\W+$/g, ''); // Trim punctuation from ends
  }

  /**
   * Post-process AI response for elderly users
   */
  postProcessResponse(text) {
    // Ensure response ends with proper punctuation
    if (!/[.!?]$/.test(text.trim())) {
      text = text.trim() + '.';
    }

    // Break up very long sentences
    if (text.length > 150) {
      const sentences = text.match(/[^.!?]+[.!?]+/g) || [text];
      text = sentences.slice(0, 2).join(' ');
    }

    // Remove any remaining unsafe content
    text = text.replace(/\b(suicide|kill|die|death)\b/gi, '[removed]');

    return text;
  }

  /**
   * User context management
   */
  getUserContext(userId) {
    if (!this.userContexts.has(userId)) {
      this.userContexts.set(userId, {
        userId,
        conversationId: `conv_${Date.now()}_${userId}`,
        messages: [],
        createdAt: new Date(),
        lastActivity: new Date()
      });
    }

    const context = this.userContexts.get(userId);

    // Clear old context if expired
    if (Date.now() - context.lastActivity > this.contextTimeout) {
      context.messages = [];
      context.conversationId = `conv_${Date.now()}_${userId}`;
    }

    context.lastActivity = new Date();
    return context;
  }

  /**
   * Update user context with new messages
   */
  updateUserContext(userId, userText, aiResponse) {
    const context = this.getUserContext(userId);

    context.messages.push({
      role: 'user',
      text: userText,
      timestamp: new Date()
    });

    context.messages.push({
      role: 'assistant',
      text: aiResponse,
      timestamp: new Date()
    });

    // Keep only last 10 messages for context
    if (context.messages.length > 10) {
      context.messages = context.messages.slice(-10);
    }
  }

  /**
   * Format conversation history for AI
   */
  formatConversationHistory(context) {
    if (context.messages.length === 0) {
      return 'This is the start of our conversation.';
    }

    return context.messages
      .slice(-4) // Last 4 messages for context
      .map(msg => `${msg.role === 'user' ? 'User' : 'Assistant'}: ${msg.text}`)
      .join('\n');
  }

  /**
   * Log conversation for analytics
   */
  async logConversation(userId, userText, aiResponse, metadata) {
    try {
      // This could be saved to a separate collection for conversation analytics
      logger.info('Conversation logged', {
        userId,
        userTextLength: userText.length,
        aiResponseLength: aiResponse.length,
        timestamp: new Date(),
        metadata
      });
    } catch (error) {
      logger.error('Failed to log conversation', { error: error.message });
    }
  }

  /**
   * Clear user context (for privacy or logout)
   */
  clearUserContext(userId) {
    this.userContexts.delete(userId);
    logger.info('User context cleared', { userId });
  }

  /**
   * Get conversation statistics
   */
  getConversationStats(userId) {
    const context = this.userContexts.get(userId);
    if (!context) {
      return null;
    }

    return {
      conversationId: context.conversationId,
      messageCount: context.messages.length,
      startTime: context.createdAt,
      lastActivity: context.lastActivity,
      duration: Date.now() - context.createdAt.getTime()
    };
  }
}

// Export singleton instance
const voiceChatService = new VoiceChatService();
export default voiceChatService;