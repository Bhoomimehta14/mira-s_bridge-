import React, { useEffect, useState, useRef } from 'react';

const LandingPage = ({ onComplete }) => {
  const [isVisible, setIsVisible] = useState(false);
  const [fadeOut, setFadeOut] = useState(false);
  const onCompleteRef = useRef(onComplete);

  // Update ref when onComplete changes, but don't trigger re-render
  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    // Immediate visibility to reduce lag
    setIsVisible(true);

    // Start fade-out after 4 seconds
    const fadeOutTimer = setTimeout(() => {
      setFadeOut(true);
    }, 4000);

    // Complete transition after 4.5 seconds
    const transitionTimer = setTimeout(() => {
      if (onCompleteRef.current) {
        onCompleteRef.current();
      }
    }, 4500);

    return () => {
      clearTimeout(fadeOutTimer);
      clearTimeout(transitionTimer);
    };
  }, []); // No dependencies - runs only once

  return (
    <div
      className={`
        fixed inset-0 z-50
        flex flex-col items-center justify-center
        overflow-hidden
        ${fadeOut ? 'opacity-0' : isVisible ? 'opacity-100' : 'opacity-0'}
      `}
    >
      {/* Simple solid background */}
      <div className="absolute inset-0 bg-cream"></div>

      {/* Main content container */}
      <div className="relative z-10 w-full max-w-6xl mx-auto px-6">
        <div className={`grid md:grid-cols-2 gap-8 items-center ${isVisible ? 'opacity-100' : 'opacity-0'}`}>

          {/* Left side - Text content */}
          <div className="text-center md:text-left space-y-6 py-4">
            {/* Welcome text */}
            <div className="space-y-4">
              <p className="text-bronze font-medium text-lg tracking-wide uppercase">
                Welcome to
              </p>
              <h1 className="font-serif text-6xl md:text-7xl lg:text-8xl text-gray-800 leading-relaxed"
                  style={{ fontFamily: 'Playfair Display, serif', lineHeight: '1.2' }}>
                Mira's
                <span className="block text-gray-700" style={{ lineHeight: '1.2' }}>
                  Bridge
                </span>
              </h1>
            </div>

            {/* Subtitle */}
            <div className="space-y-4">
              <p className="text-xl md:text-2xl text-gray-700 leading-relaxed">
                Connecting hearts across generations with love, care, and technology
              </p>

              {/* Features list */}
              <div className="flex flex-wrap gap-4 justify-center md:justify-start mt-6">
                <div className="flex items-center gap-2 text-gray-700">
                  <span className="text-2xl">💝</span>
                  <span className="text-sm font-medium">AI Companion</span>
                </div>
                <div className="flex items-center gap-2 text-gray-700">
                  <span className="text-2xl">🎙️</span>
                  <span className="text-sm font-medium">Voice Chat</span>
                </div>
                <div className="flex items-center gap-2 text-gray-700">
                  <span className="text-2xl">💊</span>
                  <span className="text-sm font-medium">Health Care</span>
                </div>
              </div>
            </div>

            {/* Mimi's message - simple */}
            <div className="pt-8">
              <div className="inline-block bg-white rounded-xl px-6 py-4 border border-gray-300">
                <p className="text-lg text-gray-800 italic">
                  "Always here to help, just like family"
                </p>
                <p className="text-sm text-gray-600 font-medium mt-2">
                  - Mimi, Your AI Assistant 💝
                </p>
              </div>
            </div>
          </div>

          {/* Right side - Photo showcase */}
          <div className="relative flex justify-center md:justify-end">
            <div className="relative">
              {/* Simple frame */}
              <div className="absolute -inset-1 bg-gray-300 rounded-3xl"></div>

              {/* Photo container - ultra simple */}
              <div className="relative w-80 h-80 md:w-96 md:h-96 rounded-3xl overflow-hidden">

                {/* The main photo */}
                <img
                  src="/images/landing/oldies.jpg"
                  alt="Loving grandparents - The heart of Grandma's Bridge"
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    // Fallback to different extensions if .jpg fails
                    const extensions = ['.png', '.jpeg', '.webp'];
                    const currentSrc = e.target.src;
                    const baseUrl = currentSrc.substring(0, currentSrc.lastIndexOf('.'));
                    const currentExt = currentSrc.substring(currentSrc.lastIndexOf('.'));
                    const currentIndex = extensions.indexOf(currentExt);

                    if (currentIndex < extensions.length - 1) {
                      e.target.src = baseUrl + extensions[currentIndex + 1];
                    } else {
                      // If all extensions fail, show beautiful fallback
                      e.target.style.display = 'none';
                      e.target.parentElement.innerHTML = `
                        <div class="w-full h-full bg-gradient-to-br from-parchment to-antique flex items-center justify-center">
                          <div class="text-center p-8">
                            <div class="text-7xl mb-4 animate-bounce-slow">👴🏼👵🏼</div>
                            <p class="text-charcoal text-lg font-medium">Mira's Bridge</p>
                            <p class="text-slate text-sm">Connecting Generations</p>
                          </div>
                        </div>
                      `;
                    }
                  }}
                />

                {/* Ultra simple hearts */}
                <div className="absolute top-4 right-4 text-2xl">💕</div>
                <div className="absolute bottom-4 left-4 text-2xl">🌸</div>
              </div>

              {/* Hearts around image */}
              <div className="absolute -top-6 left-1/2 text-3xl">💖</div>
              <div className="absolute top-1/2 -right-10 text-2xl">💗</div>
              <div className="absolute top-1/2 -left-10 text-2xl">💝</div>
            </div>
          </div>
        </div>

      </div>

    </div>
  );
};

export default React.memo(LandingPage);