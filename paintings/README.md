# Background Paintings Folder

Place your painting images in this folder to use as backgrounds.

## Supported Formats
- JPG/JPEG
- PNG
- WebP

## Recommended Specifications
- **Resolution:** Match your display resolution (e.g., 1920x1080, 2560x1440)
- **Aspect Ratio:** Match your screen (typically 16:9)
- **File Size:** Keep under 5MB for faster loading

## Adding New Paintings

1. Add your image files to this folder (e.g., `painting1.jpg`, `my-artwork.png`)
2. Open `src/main.js`
3. Find the `_loadAvailableImages()` method
4. Add your image path to the `paintings` array:

```javascript
const paintings = [
  'paintings/painting1.jpg',
  'paintings/painting2.jpg',
  'paintings/your-new-image.jpg',  // Add here
];
```

5. Reload the page - your image will appear in the dropdown

## Example Files
Currently empty - add your own paintings!
