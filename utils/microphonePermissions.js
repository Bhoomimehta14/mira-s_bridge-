/**
 * Microphone Permissions Handler
 * Comprehensive permission management for browser audio access
 */

class MicrophonePermissions {
  constructor() {
    this.hasPermission = null;
    this.isSupported = null;
    this.stream = null;
    this.permissionStatus = null;
    this.isInitialized = false;
  }

  // Initialize browser features when first accessed
  initializeIfNeeded() {
    if (typeof window !== 'undefined' && !this.isInitialized) {
      this.isInitialized = true;
      this.isSupported = this.checkBrowserSupport();
    }
  }

  /**
   * Check if browser supports required APIs
   */
  checkBrowserSupport() {
    if (typeof window === 'undefined') {
      return {
        getUserMedia: false,
        permissions: false,
        webRTC: false,
        mediaRecorder: false,
        speechRecognition: false,
        isFullySupported: false
      };
    }

    const support = {
      getUserMedia: !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia),
      permissions: !!navigator.permissions,
      webRTC: !!window.RTCPeerConnection,
      mediaRecorder: !!window.MediaRecorder,
      speechRecognition: !!(window.SpeechRecognition || window.webkitSpeechRecognition)
    };

    support.isFullySupported = Object.values(support).every(v => v === true);

    return support;
  }

  /**
   * Request microphone permission
   */
  async requestPermission(options = {}) {
    this.initializeIfNeeded();
    try {
      // Check if already have permission
      if (this.stream && this.stream.active) {
        console.log('Microphone already accessible');
        return {
          granted: true,
          stream: this.stream,
          message: 'Permission already granted'
        };
      }

      // Request permission
      const constraints = {
        audio: {
          echoCancellation: options.echoCancellation !== false,
          noiseSuppression: options.noiseSuppression !== false,
          autoGainControl: options.autoGainControl !== false,
          sampleRate: options.sampleRate || 44100,
          channelCount: options.channelCount || 1
        },
        video: false
      };

      console.log('Requesting microphone permission with constraints:', constraints);

      this.stream = await navigator.mediaDevices.getUserMedia(constraints);
      this.hasPermission = true;

      // Get audio tracks info
      const audioTracks = this.stream.getAudioTracks();
      const trackInfo = audioTracks.map(track => ({
        label: track.label,
        kind: track.kind,
        enabled: track.enabled,
        muted: track.muted,
        settings: track.getSettings()
      }));

      console.log('Microphone permission granted:', trackInfo);

      return {
        granted: true,
        stream: this.stream,
        tracks: trackInfo,
        message: 'Permission granted successfully'
      };

    } catch (error) {
      console.error('Microphone permission error:', error);

      // Parse error type
      let errorType = 'Unknown';
      let userMessage = 'Failed to access microphone';
      let solution = '';

      if (error.name === 'NotAllowedError') {
        errorType = 'Permission Denied';
        userMessage = 'Microphone access was denied';
        solution = 'Please allow microphone access in your browser settings and try again';
      } else if (error.name === 'NotFoundError') {
        errorType = 'Device Not Found';
        userMessage = 'No microphone found';
        solution = 'Please connect a microphone to your device';
      } else if (error.name === 'NotReadableError') {
        errorType = 'Device In Use';
        userMessage = 'Microphone is already in use';
        solution = 'Close other applications using the microphone and try again';
      } else if (error.name === 'OverconstrainedError') {
        errorType = 'Constraints Error';
        userMessage = 'Microphone doesn\'t support requested settings';
        solution = 'Try with default settings';
      } else if (error.name === 'SecurityError') {
        errorType = 'Security Error';
        userMessage = 'Microphone access blocked for security reasons';
        solution = 'Ensure you\'re using HTTPS or localhost';
      }

      return {
        granted: false,
        error: {
          type: errorType,
          message: userMessage,
          solution,
          originalError: error.message
        }
      };
    }
  }

  /**
   * Check current permission status
   */
  async checkPermissionStatus() {
    try {
      if (!navigator.permissions) {
        console.warn('Permissions API not supported');
        return 'unsupported';
      }

      const result = await navigator.permissions.query({ name: 'microphone' });
      this.permissionStatus = result.state;

      // Listen for permission changes
      result.addEventListener('change', () => {
        this.permissionStatus = result.state;
        console.log('Microphone permission changed to:', result.state);
        this.handlePermissionChange(result.state);
      });

      return result.state; // 'granted', 'denied', or 'prompt'

    } catch (error) {
      console.error('Failed to check permission status:', error);
      return 'error';
    }
  }

  /**
   * Handle permission status changes
   */
  handlePermissionChange(state) {
    if (state === 'denied' && this.stream) {
      this.stopStream();
    }

    // Dispatch custom event for app to handle
    window.dispatchEvent(new CustomEvent('microphonePermissionChange', {
      detail: { state }
    }));
  }

  /**
   * Stop and clean up the stream
   */
  stopStream() {
    if (this.stream) {
      this.stream.getTracks().forEach(track => {
        track.stop();
        console.log('Stopped track:', track.label);
      });
      this.stream = null;
      this.hasPermission = false;
    }
  }

  /**
   * Get available audio input devices
   */
  async getAudioDevices() {
    try {
      // Need permission first to see device labels
      if (!this.hasPermission) {
        await this.requestPermission();
      }

      const devices = await navigator.mediaDevices.enumerateDevices();
      const audioInputs = devices.filter(device => device.kind === 'audioinput');

      return audioInputs.map(device => ({
        id: device.deviceId,
        label: device.label || `Microphone ${device.deviceId.substr(0, 5)}`,
        groupId: device.groupId
      }));

    } catch (error) {
      console.error('Failed to get audio devices:', error);
      return [];
    }
  }

  /**
   * Switch to a different microphone
   */
  async switchDevice(deviceId) {
    try {
      // Stop current stream
      this.stopStream();

      // Request new stream with specific device
      const constraints = {
        audio: {
          deviceId: { exact: deviceId },
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        },
        video: false
      };

      this.stream = await navigator.mediaDevices.getUserMedia(constraints);
      this.hasPermission = true;

      console.log('Switched to device:', deviceId);
      return { success: true, stream: this.stream };

    } catch (error) {
      console.error('Failed to switch device:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Test microphone with volume meter
   */
  async testMicrophone(callback, duration = 5000) {
    try {
      if (!this.stream) {
        const result = await this.requestPermission();
        if (!result.granted) {
          throw new Error(result.error.message);
        }
      }

      const audioContext = new (window.AudioContext || window.webkitAudioContext)();
      const analyser = audioContext.createAnalyser();
      const microphone = audioContext.createMediaStreamSource(this.stream);
      const dataArray = new Uint8Array(analyser.frequencyBinCount);

      analyser.smoothingTimeConstant = 0.8;
      analyser.fftSize = 1024;
      microphone.connect(analyser);

      const checkVolume = () => {
        analyser.getByteFrequencyData(dataArray);
        const volume = dataArray.reduce((a, b) => a + b) / dataArray.length;
        const normalizedVolume = Math.min(100, Math.round((volume / 255) * 100));

        callback({
          volume: normalizedVolume,
          isActive: normalizedVolume > 5,
          timestamp: Date.now()
        });
      };

      const interval = setInterval(checkVolume, 100);

      // Auto-stop after duration
      setTimeout(() => {
        clearInterval(interval);
        microphone.disconnect();
        analyser.disconnect();
        audioContext.close();
      }, duration);

      return {
        success: true,
        message: 'Microphone test started'
      };

    } catch (error) {
      console.error('Microphone test failed:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Get browser and system info for debugging
   */
  getSystemInfo() {
    const info = {
      browser: {
        userAgent: navigator.userAgent,
        vendor: navigator.vendor,
        platform: navigator.platform,
        language: navigator.language
      },
      support: this.isSupported,
      permission: this.permissionStatus,
      stream: {
        active: this.stream?.active || false,
        tracks: this.stream?.getTracks().length || 0
      },
      https: location.protocol === 'https:',
      localhost: location.hostname === 'localhost' || location.hostname === '127.0.0.1'
    };

    return info;
  }

  /**
   * Show permission instructions based on browser
   */
  getPermissionInstructions() {
    const userAgent = navigator.userAgent.toLowerCase();
    let browser = 'unknown';
    let instructions = [];

    if (userAgent.includes('chrome') && !userAgent.includes('edge')) {
      browser = 'Chrome';
      instructions = [
        'Click the lock icon in the address bar',
        'Find "Microphone" in the permissions list',
        'Select "Allow" from the dropdown',
        'Refresh the page'
      ];
    } else if (userAgent.includes('firefox')) {
      browser = 'Firefox';
      instructions = [
        'Click the lock icon in the address bar',
        'Click the arrow next to "Blocked Temporarily"',
        'Remove the microphone block',
        'Refresh the page'
      ];
    } else if (userAgent.includes('safari')) {
      browser = 'Safari';
      instructions = [
        'Go to Safari > Preferences > Websites',
        'Select Microphone from the left sidebar',
        'Find this website in the list',
        'Change the permission to "Allow"'
      ];
    } else if (userAgent.includes('edge')) {
      browser = 'Edge';
      instructions = [
        'Click the lock icon in the address bar',
        'Click "Permissions for this site"',
        'Find "Microphone" and set to "Allow"',
        'Refresh the page'
      ];
    }

    return {
      browser,
      instructions,
      requiresHTTPS: !this.getSystemInfo().https && !this.getSystemInfo().localhost
    };
  }
}

// Lazy singleton pattern to avoid module-level instantiation
let microphonePermissionsInstance = null;

const getMicrophonePermissions = () => {
  if (!microphonePermissionsInstance) {
    microphonePermissionsInstance = new MicrophonePermissions();
  }
  return microphonePermissionsInstance;
};

export default getMicrophonePermissions;