import React from 'react';

const FeatureCard = ({ icon, title, description, isActive, onClick, comingSoon }) => {
  const handleClick = () => {
    if (!comingSoon && onClick) {
      onClick();
    }
  };

  return (
    <button
      onClick={handleClick}
      disabled={comingSoon}
      className={`
        relative group
        bg-linen/95 backdrop-blur-sm
        rounded-2xl p-6
        shadow-lg hover:shadow-2xl
        border-2 border-bronze/60
        transition-all duration-300
        transform hover:scale-105 hover:-translate-y-1
        w-full text-center
        ${comingSoon
          ? 'opacity-75 cursor-not-allowed grayscale'
          : 'cursor-pointer hover:border-gold/80'
        }
        ${isActive ? 'ring-4 ring-emerald/40 scale-105' : ''}
      `}
    >
      {/* Gradient overlay on hover */}
      <div className="absolute inset-0 bg-gradient-to-br from-emerald/10 to-burgundy/10 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>

      {/* Content */}
      <div className="relative flex flex-col items-center space-y-4">
        {/* Icon with animation */}
        <div className={`
          text-6xl mb-2
          transform transition-transform duration-300
          group-hover:scale-110 group-hover:rotate-3
          ${comingSoon ? '' : 'group-hover:animate-bounce'}
        `}
        style={{
          filter: 'brightness(2.5) contrast(0.7)',
          opacity: 0.9
        }}>
          {icon}
        </div>

        {/* Title with warm font */}
        <h3 className="font-rounded text-xl text-gray-800 font-semibold">
          {title}
        </h3>

        {/* Description */}
        {description && (
          <p className="text-sm text-gray-700 font-sans">
            {description}
          </p>
        )}

        {/* Coming Soon badge */}
        {comingSoon && (
          <span className="
            inline-block px-4 py-1
            bg-parchment/90 text-gray-700
            text-xs font-rounded font-medium
            rounded-full border border-bronze/70
            animate-pulse
          ">
            Coming Soon
          </span>
        )}

        {/* Ready indicator */}
        {!comingSoon && (
          <div className="absolute -top-2 -right-2 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
            <span className="
              inline-block w-8 h-8
              bg-gradient-to-r from-gold to-brass
              rounded-full
              flex items-center justify-center
              text-white text-sm
              animate-pulse shadow-md
            ">
              ✓
            </span>
          </div>
        )}
      </div>

      {/* Decorative corner accent */}
      <div className="absolute top-0 left-0 w-16 h-16 overflow-hidden rounded-tl-2xl">
        <div className="absolute -top-8 -left-8 w-16 h-16 bg-gradient-to-br from-gold/20 to-transparent transform rotate-45"></div>
      </div>
    </button>
  );
};

export default FeatureCard;