import React from 'react';

const BottomNav = ({ activeTab, setActiveTab }) => {
  const navItems = [
    {
      id: 'home',
      label: 'Home',
      icon: '🏠',
    },
    {
      id: 'health',
      label: 'Health',
      icon: '❤️',
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: '⚙️',
    },
  ];

  return (
    <nav className="
      fixed bottom-0 left-0 right-0
      bg-linen/95 backdrop-blur-md
      border-t-2 border-bronze/50
      px-4 py-3
      shadow-2xl z-40
    ">
      <div className="flex justify-around items-center max-w-lg mx-auto">
        {navItems.map((item) => (
          <button
            key={item.id}
            onClick={() => setActiveTab(item.id)}
            className={`
              relative group
              flex flex-col items-center
              space-y-1 p-3
              rounded-xl
              transition-all duration-300
              transform hover:scale-110
              ${activeTab === item.id
                ? 'text-emerald scale-110'
                : 'text-gray-600 hover:text-forest'
              }
            `}
          >
            {/* Active indicator dot */}
            {activeTab === item.id && (
              <div className="absolute -top-1 left-1/2 transform -translate-x-1/2">
                <span className="block w-2 h-2 bg-emerald rounded-full animate-pulse"></span>
              </div>
            )}

            {/* Icon with bounce on hover */}
            <div className={`
              text-2xl transition-transform duration-300
              ${activeTab === item.id ? '' : 'group-hover:animate-bounce'}
            `}>
              {item.icon}
            </div>

            {/* Label */}
            <span className={`
              text-xs font-rounded font-medium
              transition-all duration-300
              ${activeTab === item.id ? 'font-bold' : ''}
            `}>
              {item.label}
            </span>

            {/* Hover background */}
            <div className={`
              absolute inset-0 rounded-xl
              bg-gradient-to-br from-emerald/10 to-forest/10
              opacity-0 group-hover:opacity-100
              transition-opacity duration-300
              -z-10
            `}></div>
          </button>
        ))}
      </div>
    </nav>
  );
};

export default BottomNav;