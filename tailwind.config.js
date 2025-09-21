/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // Darker Old Money palette
        // Sophisticated, deeper colors
        emerald: '#8FBC8F',      // Darker emerald green
        hunter: '#9BB5B0',       // Darker hunter green
        forest: '#A8C09A',       // Darker forest green

        burgundy: '#C49BA3',     // Darker burgundy
        maroon: '#B08B8B',       // Darker maroon/dusty rose
        wine: '#D1A8A8',         // Darker wine

        navy: '#9AABB8',         // Darker navy blue
        oxford: '#A8BCD1',       // Darker oxford blue
        midnight: '#B5CAD6',     // Darker midnight blue

        // Deeper metallic accents
        gold: '#DAA520',         // Darker gold
        brass: '#CD7F32',        // Darker brass
        bronze: '#B8860B',       // Darker bronze

        // Deeper neutrals
        cream: '#F5F5DC',        // Deeper cream (beige)
        linen: '#FAF0E6',        // Deeper linen
        alabaster: '#F8F8FF',    // Slightly off-white
        parchment: '#F0E68C',    // Deeper parchment

        // Supporting colors
        charcoal: '#8B8B8B',     // Light charcoal
        slate: '#B0BEC5',        // Light slate
        taupe: '#D7CCC8',        // Light taupe

        // Keep compatibility colors
        ivory: '#FFFEF9',
        pearl: '#FEFEFE',
        cocoa: '#A1887F',
        walnut: '#BCAAA4',
        copper: '#D7A86E',
        dustyrose: '#E8D5D5',
        sage: '#C8E6C9',
        champagne: '#F9F7ED',
        antique: '#F5F1E8',
        mauve: '#E1BEE7',
        mint: '#E0F2F1',
        peach: '#FFE0B2',
        shadow: 'rgba(139, 139, 139, 0.1)',
      },
      fontFamily: {
        serif: ['Playfair Display', 'Georgia', 'serif'],
        sans: ['Poppins', 'Inter', 'system-ui', 'sans-serif'],
        rounded: ['Baloo 2', 'Quicksand', 'sans-serif'],
        friendly: ['Pacifico', 'cursive'],
      },
      animation: {
        'pulse-soft': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
    },
  },
  plugins: [],
}

