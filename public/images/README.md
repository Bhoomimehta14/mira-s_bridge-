# Images Folder Structure

## 📂 Folder Organization

### 🎭 `/landing/`
**Purpose**: Images for the landing page
- **Landing page hero images**
- **Background images**
- **Welcome graphics**
- **Intro animations**

**Recommended formats**: PNG, JPG, SVG
**Recommended sizes**: 1920x1080 (Full HD) or larger

### 🎨 `/icons/`
**Purpose**: Icons and small graphics
- **Feature icons**
- **Navigation icons**
- **Status indicators**
- **UI elements**

**Recommended formats**: SVG, PNG
**Recommended sizes**: 24x24, 48x48, 96x96

### 👤 `/avatars/`
**Purpose**: Profile pictures and character images
- **User avatars**
- **AI assistant avatars**
- **Character illustrations**
- **Profile pictures**

**Recommended formats**: PNG, JPG
**Recommended sizes**: 100x100, 200x200, 400x400

### 🌄 `/backgrounds/`
**Purpose**: Background images and patterns
- **Page backgrounds**
- **Section backgrounds**
- **Texture patterns**
- **Decorative elements**

**Recommended formats**: PNG, JPG, SVG
**Recommended sizes**: 1920x1080 or larger

## 🖼️ How to Add Images

### 1. **Add Landing Page Image**
```
1. Save your image as: public/images/landing/hero-image.jpg
2. Use in component: /images/landing/hero-image.jpg
```

### 2. **Example Usage in Code**
```jsx
// In a React component
<img src="/images/landing/hero-image.jpg" alt="Welcome to Grandma's Bridge" />

// As background in CSS
background-image: url('/images/landing/hero-image.jpg');
```

### 3. **Supported Formats**
- ✅ **PNG** - Best for images with transparency
- ✅ **JPG/JPEG** - Best for photos and complex images
- ✅ **SVG** - Best for icons and simple graphics
- ✅ **WebP** - Modern format, smaller file sizes

## 📏 Image Size Recommendations

### Landing Page Images
- **Hero Images**: 1920x1080px (16:9 ratio)
- **Feature Images**: 800x600px (4:3 ratio)
- **Background Images**: 2560x1440px or larger

### Icons
- **Small Icons**: 24x24px
- **Medium Icons**: 48x48px
- **Large Icons**: 96x96px

### Avatars
- **Profile Pictures**: 200x200px
- **Large Avatars**: 400x400px

## 🎯 File Naming Convention

Use descriptive, lowercase names with hyphens:
- ✅ `hero-image.jpg`
- ✅ `elderly-woman-smiling.png`
- ✅ `medication-reminder-icon.svg`
- ❌ `IMG_001.jpg`
- ❌ `MyImage.PNG`

## 📱 Responsive Images

For different screen sizes, consider adding multiple sizes:
```
landing/
  hero-image-large.jpg    (1920x1080)
  hero-image-medium.jpg   (1280x720)
  hero-image-small.jpg    (640x360)
```

## 🎨 Current Project Colors

When creating images, use these brand colors:
- **Pearl**: #f8f6f0
- **Cream**: #f5f1e8
- **Blush**: #ffb6c1
- **Lavender**: #e6e6fa
- **Butter**: #fff8dc
- **Cocoa**: #8b4513

## 📝 Quick Start

1. **Add your landing page image**:
   - Save it as: `public/images/landing/your-image-name.jpg`
   - Use it in code: `/images/landing/your-image-name.jpg`

2. **The path `public/images/landing/` is ready for your pictures!**