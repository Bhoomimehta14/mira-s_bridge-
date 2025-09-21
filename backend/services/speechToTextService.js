/**
 * Universal Speech-to-Text Service
 * Supports multiple providers with automatic fallback
 */

import fetch from 'node-fetch';
import fs from 'fs/promises';
import { createReadStream } from 'fs';
import FormData from 'form-data';
import logger from '../utils/logger.js';

class SpeechToTextService {
  constructor() {
    this.providers = {
      assemblyai: {
        enabled: false,
        apiKey: process.env.ASSEMBLYAI_API_KEY,
        baseUrl: 'https://api.assemblyai.com/v2'
      },
      openai: {
        enabled: false,
        apiKey: process.env.OPENAI_API_KEY,
        baseUrl: 'https://api.openai.com/v1'
      },
      google: {
        enabled: false,
        apiKey: process.env.GOOGLE_SPEECH_API_KEY,
        baseUrl: 'https://speech.googleapis.com/v1'
      },
      azure: {
        enabled: false,
        apiKey: process.env.AZURE_SPEECH_KEY,
        region: process.env.AZURE_SPEECH_REGION || 'eastus',
        baseUrl: null
      },
      deepgram: {
        enabled: false,
        apiKey: process.env.DEEPGRAM_API_KEY,
        baseUrl: 'https://api.deepgram.com/v1'
      }
    };

    this.initializeProviders();
    this.defaultProvider = this.selectDefaultProvider();
  }

  /**
   * Initialize and validate providers
   */
  initializeProviders() {
    // Check Assembly AI
    if (this.providers.assemblyai.apiKey &&
        this.providers.assemblyai.apiKey !== 'YOUR_ASSEMBLYAI_API_KEY_HERE') {
      this.providers.assemblyai.enabled = true;
      logger.info('Assembly AI speech-to-text enabled');
    }

    // Check OpenAI Whisper
    if (this.providers.openai.apiKey &&
        this.providers.openai.apiKey !== 'YOUR_OPENAI_API_KEY_HERE') {
      this.providers.openai.enabled = true;
      logger.info('OpenAI Whisper speech-to-text enabled');
    }

    // Check Google Cloud Speech
    if (this.providers.google.apiKey &&
        this.providers.google.apiKey !== 'YOUR_GOOGLE_SPEECH_API_KEY_HERE') {
      this.providers.google.enabled = true;
      logger.info('Google Cloud Speech enabled');
    }

    // Check Azure Speech
    if (this.providers.azure.apiKey &&
        this.providers.azure.apiKey !== 'YOUR_AZURE_SPEECH_KEY_HERE') {
      this.providers.azure.enabled = true;
      this.providers.azure.baseUrl =
        `https://${this.providers.azure.region}.stt.speech.microsoft.com`;
      logger.info('Azure Speech Services enabled');
    }

    // Check Deepgram
    if (this.providers.deepgram.apiKey &&
        this.providers.deepgram.apiKey !== 'YOUR_DEEPGRAM_API_KEY_HERE') {
      this.providers.deepgram.enabled = true;
      logger.info('Deepgram speech-to-text enabled');
    }
  }

  /**
   * Select the best available provider
   */
  selectDefaultProvider() {
    // Priority order based on accuracy and features
    const priority = ['assemblyai', 'deepgram', 'openai', 'google', 'azure'];

    for (const provider of priority) {
      if (this.providers[provider].enabled) {
        logger.info(`Default speech-to-text provider: ${provider}`);
        return provider;
      }
    }

    logger.warn('No speech-to-text provider configured');
    return null;
  }

  /**
   * Get status of all providers
   */
  getProvidersStatus() {
    const status = {};
    for (const [name, provider] of Object.entries(this.providers)) {
      status[name] = {
        enabled: provider.enabled,
        configured: !!provider.apiKey &&
                   !provider.apiKey.includes('YOUR_') &&
                   !provider.apiKey.includes('_HERE')
      };
    }
    return status;
  }

  /**
   * Main transcribe method with automatic fallback
   */
  async transcribe(audioPath, options = {}) {
    const provider = options.provider || this.defaultProvider;

    if (!provider) {
      throw new Error('No speech-to-text provider configured. Please add API keys to .env file.');
    }

    try {
      logger.info(`Transcribing with ${provider}`, { audioPath });

      switch (provider) {
        case 'assemblyai':
          return await this.transcribeWithAssemblyAI(audioPath, options);
        case 'openai':
          return await this.transcribeWithOpenAI(audioPath, options);
        case 'google':
          return await this.transcribeWithGoogle(audioPath, options);
        case 'azure':
          return await this.transcribeWithAzure(audioPath, options);
        case 'deepgram':
          return await this.transcribeWithDeepgram(audioPath, options);
        default:
          throw new Error(`Unknown provider: ${provider}`);
      }
    } catch (error) {
      logger.error(`Transcription failed with ${provider}`, { error: error.message });

      // Try fallback providers
      if (options.allowFallback !== false) {
        return await this.tryFallbackProviders(audioPath, options, provider);
      }

      throw error;
    }
  }

  /**
   * Try fallback providers if primary fails
   */
  async tryFallbackProviders(audioPath, options, failedProvider) {
    const providers = Object.keys(this.providers).filter(
      p => p !== failedProvider && this.providers[p].enabled
    );

    for (const provider of providers) {
      try {
        logger.info(`Trying fallback provider: ${provider}`);
        return await this.transcribe(audioPath, {
          ...options,
          provider,
          allowFallback: false
        });
      } catch (error) {
        logger.warn(`Fallback provider ${provider} failed`, { error: error.message });
      }
    }

    throw new Error('All speech-to-text providers failed');
  }

  /**
   * Transcribe with Assembly AI
   */
  async transcribeWithAssemblyAI(audioPath, options) {
    const { apiKey, baseUrl } = this.providers.assemblyai;

    // Upload audio
    const uploadUrl = await this.uploadToAssemblyAI(audioPath, apiKey, baseUrl);

    // Request transcription
    const response = await fetch(`${baseUrl}/transcript`, {
      method: 'POST',
      headers: {
        'authorization': apiKey,
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        audio_url: uploadUrl,
        language_code: options.language || 'en_us',
        punctuate: true,
        format_text: true,
        disfluencies: false,
        speaker_labels: options.speakerLabels || false
      })
    });

    const transcript = await response.json();

    // Poll for completion
    return await this.pollAssemblyAI(transcript.id, apiKey, baseUrl);
  }

  /**
   * Upload audio to Assembly AI
   */
  async uploadToAssemblyAI(audioPath, apiKey, baseUrl) {
    const fileStream = createReadStream(audioPath);
    const stats = await fs.stat(audioPath);

    const response = await fetch(`${baseUrl}/upload`, {
      method: 'POST',
      headers: {
        'authorization': apiKey,
        'content-type': 'application/octet-stream',
        'content-length': stats.size
      },
      body: fileStream
    });

    const data = await response.json();
    return data.upload_url;
  }

  /**
   * Poll Assembly AI for results
   */
  async pollAssemblyAI(transcriptId, apiKey, baseUrl) {
    const maxAttempts = 60;
    const pollInterval = 1000;

    for (let i = 0; i < maxAttempts; i++) {
      const response = await fetch(`${baseUrl}/transcript/${transcriptId}`, {
        headers: { 'authorization': apiKey }
      });

      const result = await response.json();

      if (result.status === 'completed') {
        return {
          text: result.text,
          confidence: result.confidence,
          words: result.words,
          provider: 'assemblyai'
        };
      } else if (result.status === 'error') {
        throw new Error(result.error);
      }

      await new Promise(resolve => setTimeout(resolve, pollInterval));
    }

    throw new Error('Transcription timeout');
  }

  /**
   * Transcribe with OpenAI Whisper
   */
  async transcribeWithOpenAI(audioPath, options) {
    const { apiKey, baseUrl } = this.providers.openai;

    const formData = new FormData();
    formData.append('file', createReadStream(audioPath));
    formData.append('model', 'whisper-1');

    if (options.language) {
      formData.append('language', options.language);
    }

    const response = await fetch(`${baseUrl}/audio/transcriptions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`
      },
      body: formData
    });

    if (!response.ok) {
      throw new Error(`OpenAI API error: ${response.status}`);
    }

    const result = await response.json();

    return {
      text: result.text,
      provider: 'openai'
    };
  }

  /**
   * Transcribe with Google Cloud Speech
   */
  async transcribeWithGoogle(audioPath, options) {
    const { apiKey, baseUrl } = this.providers.google;

    // Read audio file
    const audioContent = await fs.readFile(audioPath);
    const audioBase64 = audioContent.toString('base64');

    const requestBody = {
      config: {
        encoding: 'WEBM_OPUS',
        sampleRateHertz: 48000,
        languageCode: options.language || 'en-US',
        enableAutomaticPunctuation: true,
        model: 'latest_long',
        useEnhanced: true
      },
      audio: {
        content: audioBase64
      }
    };

    const response = await fetch(
      `${baseUrl}/speech:recognize?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody)
      }
    );

    if (!response.ok) {
      throw new Error(`Google Speech API error: ${response.status}`);
    }

    const result = await response.json();

    const transcript = result.results
      ?.map(r => r.alternatives[0].transcript)
      .join(' ') || '';

    const confidence = result.results
      ?.reduce((acc, r) => acc + r.alternatives[0].confidence, 0) /
      result.results?.length || 0;

    return {
      text: transcript,
      confidence,
      provider: 'google'
    };
  }

  /**
   * Transcribe with Azure Speech Services
   */
  async transcribeWithAzure(audioPath, options) {
    const { apiKey, baseUrl } = this.providers.azure;

    const audioContent = await fs.readFile(audioPath);

    const response = await fetch(
      `${baseUrl}/speech/recognition/conversation/cognitiveservices/v1?language=${options.language || 'en-US'}`,
      {
        method: 'POST',
        headers: {
          'Ocp-Apim-Subscription-Key': apiKey,
          'Content-Type': 'audio/webm; codecs=opus',
          'Accept': 'application/json'
        },
        body: audioContent
      }
    );

    if (!response.ok) {
      throw new Error(`Azure Speech API error: ${response.status}`);
    }

    const result = await response.json();

    return {
      text: result.DisplayText || result.RecognizedText || '',
      confidence: result.Confidence,
      provider: 'azure'
    };
  }

  /**
   * Transcribe with Deepgram
   */
  async transcribeWithDeepgram(audioPath, options) {
    const { apiKey, baseUrl } = this.providers.deepgram;

    const audioContent = await fs.readFile(audioPath);

    const queryParams = new URLSearchParams({
      model: options.model || 'nova-2',
      language: options.language || 'en',
      punctuate: 'true',
      diarize: options.speakerLabels ? 'true' : 'false',
      smart_format: 'true'
    });

    const response = await fetch(
      `${baseUrl}/listen?${queryParams}`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Token ${apiKey}`,
          'Content-Type': 'audio/webm'
        },
        body: audioContent
      }
    );

    if (!response.ok) {
      throw new Error(`Deepgram API error: ${response.status}`);
    }

    const result = await response.json();

    return {
      text: result.results.channels[0].alternatives[0].transcript,
      confidence: result.results.channels[0].alternatives[0].confidence,
      words: result.results.channels[0].alternatives[0].words,
      provider: 'deepgram'
    };
  }

  /**
   * Check which providers need API keys
   */
  getMissingApiKeys() {
    const missing = [];

    for (const [name, provider] of Object.entries(this.providers)) {
      if (!provider.enabled) {
        const envVar = this.getEnvVarName(name);
        missing.push({
          provider: name,
          envVar,
          signupUrl: this.getSignupUrl(name)
        });
      }
    }

    return missing;
  }

  /**
   * Get environment variable name for provider
   */
  getEnvVarName(provider) {
    const envVars = {
      assemblyai: 'ASSEMBLYAI_API_KEY',
      openai: 'OPENAI_API_KEY',
      google: 'GOOGLE_SPEECH_API_KEY',
      azure: 'AZURE_SPEECH_KEY',
      deepgram: 'DEEPGRAM_API_KEY'
    };
    return envVars[provider];
  }

  /**
   * Get signup URL for provider
   */
  getSignupUrl(provider) {
    const urls = {
      assemblyai: 'https://www.assemblyai.com',
      openai: 'https://platform.openai.com',
      google: 'https://cloud.google.com/speech-to-text',
      azure: 'https://azure.microsoft.com/services/cognitive-services/speech-to-text/',
      deepgram: 'https://deepgram.com'
    };
    return urls[provider];
  }
}

// Export singleton instance
const speechToTextService = new SpeechToTextService();
export default speechToTextService;