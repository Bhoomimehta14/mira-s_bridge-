import React from 'react';

const MimiAvatar = ({ size = 'medium', isAnimated = false }) => {
  const sizes = {
    small: 'w-12 h-12',
    medium: 'w-16 h-16',
    large: 'w-24 h-24',
  };

  return (
    <div className={`
      ${sizes[size]}
      relative inline-flex items-center justify-center
      bg-gradient-to-br from-rose/30 to-coral/30
      rounded-full
      ${isAnimated ? 'animate-pulse' : ''}
    `}>
      {/* Soft glow effect */}
      <div className="absolute inset-0 rounded-full bg-coral/20 blur-md"></div>

      {/* Mimi's face - warm heart emoji */}
      <span className="text-3xl z-10">💝</span>

      {/* Optional animation sparkles */}
      {isAnimated && (
        <>
          <div className="absolute -top-1 -right-1 text-xs animate-sparkle">✨</div>
          <div className="absolute -bottom-1 -left-1 text-xs animate-sparkle-delayed">✨</div>
        </>
      )}
    </div>
  );
};

export default MimiAvatar;