/**
 * Browser Speech Recognition
 * Fallback speech-to-text using Web Speech API
 */

class BrowserSpeechRecognition {
  constructor() {
    this.recognition = null;
    this.isListening = false;
    this.isSupported = this.checkSupport();
    this.language = 'en-US';
    this.continuous = false;
    this.interimResults = true;
    this.maxAlternatives = 3;
    this.callbacks = {};
  }

  /**
   * Check if browser supports Web Speech API
   */
  checkSupport() {
    if (typeof window === 'undefined') {
      return false;
    }

    const SpeechRecognition = window.SpeechRecognition ||
                             window.webkitSpeechRecognition ||
                             window.mozSpeechRecognition ||
                             window.msSpeechRecognition;

    if (SpeechRecognition) {
      this.SpeechRecognition = SpeechRecognition;
      return true;
    }
    return false;
  }

  /**
   * Initialize speech recognition
   */
  initialize(options = {}) {
    if (!this.isSupported) {
      throw new Error('Browser does not support speech recognition');
    }

    this.recognition = new this.SpeechRecognition();

    // Configure recognition
    this.recognition.continuous = options.continuous || this.continuous;
    this.recognition.interimResults = options.interimResults !== false;
    this.recognition.maxAlternatives = options.maxAlternatives || this.maxAlternatives;
    this.recognition.lang = options.language || this.language;

    // Set up event handlers
    this.setupEventHandlers();

    console.log('Browser speech recognition initialized', {
      continuous: this.recognition.continuous,
      interimResults: this.recognition.interimResults,
      language: this.recognition.lang
    });

    return this;
  }

  /**
   * Set up event handlers
   */
  setupEventHandlers() {
    // Handle results
    this.recognition.onresult = (event) => {
      const results = this.processResults(event.results);

      if (this.callbacks.onResult) {
        this.callbacks.onResult(results);
      }

      // Check for final results
      const finalResult = results.find(r => r.isFinal);
      if (finalResult && this.callbacks.onFinalResult) {
        this.callbacks.onFinalResult(finalResult);
      }

      // Check for interim results
      const interimResult = results.find(r => !r.isFinal);
      if (interimResult && this.callbacks.onInterimResult) {
        this.callbacks.onInterimResult(interimResult);
      }
    };

    // Handle errors
    this.recognition.onerror = (event) => {
      console.error('Speech recognition error:', event.error);

      const errorInfo = this.parseError(event.error);

      if (this.callbacks.onError) {
        this.callbacks.onError(errorInfo);
      }

      // Auto-restart for certain errors
      if (event.error === 'no-speech' && this.recognition.continuous) {
        console.log('No speech detected, continuing...');
      } else if (event.error === 'audio-capture') {
        this.stop();
      }
    };

    // Handle start
    this.recognition.onstart = () => {
      this.isListening = true;
      console.log('Speech recognition started');

      if (this.callbacks.onStart) {
        this.callbacks.onStart();
      }
    };

    // Handle end
    this.recognition.onend = () => {
      this.isListening = false;
      console.log('Speech recognition ended');

      if (this.callbacks.onEnd) {
        this.callbacks.onEnd();
      }

      // Auto-restart if continuous mode
      if (this.continuous && !this.stopRequested) {
        console.log('Restarting continuous recognition...');
        setTimeout(() => this.start(), 100);
      }
    };

    // Handle speech start
    this.recognition.onspeechstart = () => {
      console.log('Speech detected');
      if (this.callbacks.onSpeechStart) {
        this.callbacks.onSpeechStart();
      }
    };

    // Handle speech end
    this.recognition.onspeechend = () => {
      console.log('Speech ended');
      if (this.callbacks.onSpeechEnd) {
        this.callbacks.onSpeechEnd();
      }
    };

    // Handle no match
    this.recognition.onnomatch = () => {
      console.log('No speech match');
      if (this.callbacks.onNoMatch) {
        this.callbacks.onNoMatch();
      }
    };

    // Handle audio start
    this.recognition.onaudiostart = () => {
      console.log('Audio capture started');
      if (this.callbacks.onAudioStart) {
        this.callbacks.onAudioStart();
      }
    };

    // Handle audio end
    this.recognition.onaudioend = () => {
      console.log('Audio capture ended');
      if (this.callbacks.onAudioEnd) {
        this.callbacks.onAudioEnd();
      }
    };
  }

  /**
   * Process recognition results
   */
  processResults(results) {
    const processed = [];

    for (let i = 0; i < results.length; i++) {
      const result = results[i];
      const alternatives = [];

      for (let j = 0; j < result.length; j++) {
        alternatives.push({
          transcript: result[j].transcript,
          confidence: result[j].confidence || 0
        });
      }

      processed.push({
        transcript: result[0].transcript,
        confidence: result[0].confidence || 0,
        isFinal: result.isFinal,
        alternatives,
        timestamp: Date.now()
      });
    }

    return processed;
  }

  /**
   * Parse error types
   */
  parseError(error) {
    const errorMap = {
      'no-speech': {
        type: 'No Speech',
        message: 'No speech was detected',
        solution: 'Please speak clearly into the microphone'
      },
      'audio-capture': {
        type: 'Audio Capture Failed',
        message: 'Failed to capture audio',
        solution: 'Check microphone connection and permissions'
      },
      'not-allowed': {
        type: 'Permission Denied',
        message: 'Microphone permission was denied',
        solution: 'Allow microphone access in browser settings'
      },
      'service-not-allowed': {
        type: 'Service Not Allowed',
        message: 'Speech recognition service not allowed',
        solution: 'Use HTTPS or localhost'
      },
      'bad-grammar': {
        type: 'Grammar Error',
        message: 'Grammar list error',
        solution: 'Check recognition grammar configuration'
      },
      'language-not-supported': {
        type: 'Language Not Supported',
        message: 'Selected language is not supported',
        solution: 'Choose a supported language'
      },
      'network': {
        type: 'Network Error',
        message: 'Network communication failed',
        solution: 'Check internet connection'
      },
      'aborted': {
        type: 'Aborted',
        message: 'Recognition was aborted',
        solution: 'Try starting recognition again'
      }
    };

    return errorMap[error] || {
      type: 'Unknown Error',
      message: error,
      solution: 'Please try again'
    };
  }

  /**
   * Start recognition
   */
  start() {
    if (!this.isSupported) {
      throw new Error('Speech recognition not supported');
    }

    if (!this.recognition) {
      this.initialize();
    }

    this.stopRequested = false;

    try {
      this.recognition.start();
      return { success: true, message: 'Recognition started' };
    } catch (error) {
      if (error.message.includes('already started')) {
        console.log('Recognition already active');
        return { success: true, message: 'Already listening' };
      }
      throw error;
    }
  }

  /**
   * Stop recognition
   */
  stop() {
    if (!this.recognition) {
      return { success: false, message: 'Not initialized' };
    }

    this.stopRequested = true;
    this.continuous = false;

    try {
      this.recognition.stop();
      return { success: true, message: 'Recognition stopped' };
    } catch (error) {
      console.error('Stop error:', error);
      return { success: false, message: error.message };
    }
  }

  /**
   * Abort recognition
   */
  abort() {
    if (!this.recognition) {
      return { success: false, message: 'Not initialized' };
    }

    this.stopRequested = true;

    try {
      this.recognition.abort();
      return { success: true, message: 'Recognition aborted' };
    } catch (error) {
      console.error('Abort error:', error);
      return { success: false, message: error.message };
    }
  }

  /**
   * Set language
   */
  setLanguage(languageCode) {
    this.language = languageCode;

    if (this.recognition) {
      this.recognition.lang = languageCode;
    }

    console.log('Language set to:', languageCode);
    return { success: true, language: languageCode };
  }

  /**
   * Set continuous mode
   */
  setContinuous(enabled) {
    this.continuous = enabled;

    if (this.recognition) {
      this.recognition.continuous = enabled;
    }

    console.log('Continuous mode:', enabled);
    return { success: true, continuous: enabled };
  }

  /**
   * Set interim results
   */
  setInterimResults(enabled) {
    this.interimResults = enabled;

    if (this.recognition) {
      this.recognition.interimResults = enabled;
    }

    console.log('Interim results:', enabled);
    return { success: true, interimResults: enabled };
  }

  /**
   * Set callbacks
   */
  on(event, callback) {
    const validEvents = [
      'result', 'finalResult', 'interimResult', 'error',
      'start', 'end', 'speechStart', 'speechEnd',
      'noMatch', 'audioStart', 'audioEnd'
    ];

    const eventName = 'on' + event.charAt(0).toUpperCase() + event.slice(1);

    if (validEvents.includes(event)) {
      this.callbacks[eventName] = callback;
      return { success: true, event };
    }

    throw new Error(`Invalid event: ${event}`);
  }

  /**
   * Remove callback
   */
  off(event) {
    const eventName = 'on' + event.charAt(0).toUpperCase() + event.slice(1);
    delete this.callbacks[eventName];
    return { success: true, event };
  }

  /**
   * Get supported languages
   */
  getSupportedLanguages() {
    return [
      { code: 'en-US', name: 'English (United States)' },
      { code: 'en-GB', name: 'English (United Kingdom)' },
      { code: 'en-AU', name: 'English (Australia)' },
      { code: 'en-CA', name: 'English (Canada)' },
      { code: 'en-IN', name: 'English (India)' },
      { code: 'es-ES', name: 'Spanish (Spain)' },
      { code: 'es-MX', name: 'Spanish (Mexico)' },
      { code: 'fr-FR', name: 'French (France)' },
      { code: 'de-DE', name: 'German (Germany)' },
      { code: 'it-IT', name: 'Italian (Italy)' },
      { code: 'pt-BR', name: 'Portuguese (Brazil)' },
      { code: 'pt-PT', name: 'Portuguese (Portugal)' },
      { code: 'ru-RU', name: 'Russian' },
      { code: 'ja-JP', name: 'Japanese' },
      { code: 'ko-KR', name: 'Korean' },
      { code: 'zh-CN', name: 'Chinese (Mandarin)' },
      { code: 'zh-TW', name: 'Chinese (Traditional)' },
      { code: 'hi-IN', name: 'Hindi' },
      { code: 'ar-SA', name: 'Arabic' },
      { code: 'nl-NL', name: 'Dutch' },
      { code: 'sv-SE', name: 'Swedish' },
      { code: 'no-NO', name: 'Norwegian' },
      { code: 'da-DK', name: 'Danish' },
      { code: 'fi-FI', name: 'Finnish' },
      { code: 'pl-PL', name: 'Polish' },
      { code: 'tr-TR', name: 'Turkish' },
      { code: 'th-TH', name: 'Thai' },
      { code: 'vi-VN', name: 'Vietnamese' },
      { code: 'id-ID', name: 'Indonesian' },
      { code: 'ms-MY', name: 'Malay' }
    ];
  }

  /**
   * Check browser compatibility
   */
  getBrowserInfo() {
    const userAgent = navigator.userAgent.toLowerCase();
    let browser = 'Unknown';
    let supported = false;

    if (userAgent.includes('chrome') && !userAgent.includes('edge')) {
      browser = 'Chrome';
      supported = true;
    } else if (userAgent.includes('safari') && !userAgent.includes('chrome')) {
      browser = 'Safari';
      supported = true;
    } else if (userAgent.includes('firefox')) {
      browser = 'Firefox';
      supported = false; // Firefox doesn't support Web Speech API
    } else if (userAgent.includes('edge')) {
      browser = 'Edge';
      supported = true;
    }

    return {
      browser,
      supported,
      userAgent,
      isHttps: location.protocol === 'https:',
      isLocalhost: location.hostname === 'localhost' || location.hostname === '127.0.0.1'
    };
  }
}

// Export singleton instance
const browserSpeechRecognition = new BrowserSpeechRecognition();
export default browserSpeechRecognition;