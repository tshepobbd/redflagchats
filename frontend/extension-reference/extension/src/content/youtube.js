// Content script to inject ClipForge button on YouTube pages

console.log('[CLIPFORGE CONTENT] Content script loaded');

// Function to extract video ID from YouTube URL
function extractVideoId(url) {
  if (!url) return null;
  const match = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&\n?#]+)/);
  return match ? match[1] : null;
}

// Function to get current YouTube video URL
function getYouTubeVideoUrl() {
  const urlParams = new URLSearchParams(window.location.search);
  const videoId = urlParams.get('v');
  if (videoId) {
    return `https://www.youtube.com/watch?v=${videoId}`;
  }
  return null;
}

// Function to get YouTube video title
function getYouTubeVideoTitle() {
  // Try different selectors for YouTube video title
  const titleSelectors = [
    'h1.ytd-watch-metadata yt-formatted-string',
    'h1.title.ytd-video-primary-info-renderer',
    'h1.ytd-watch-metadata',
    '.ytd-watch-metadata h1',
    'h1.ytd-video-primary-info-renderer'
  ];
  
  for (const selector of titleSelectors) {
    const element = document.querySelector(selector);
    if (element) {
      return element.textContent?.trim() || 'Untitled Video';
    }
  }
  
  return document.title.replace(' - YouTube', '') || 'Untitled Video';
}

// Function to create ClipForge button
function createClipForgeButton() {
  // Create a yt-button-shape wrapper to match YouTube's button structure
  const buttonWrapper = document.createElement('yt-button-shape');
  buttonWrapper.id = 'clippr-button-shape';
  buttonWrapper.className = 'style-scope ytd-menu-renderer';
  
  const button = document.createElement('button');
  button.innerHTML = 'Clippr';
  button.className = 'clippr-btn';
  button.style.cssText = `
    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
    color: white;
    border: none;
    padding: 10px 16px;
    border-radius: 18px;
    font-size: 14px;
    font-weight: 500;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 40px;
    height: 36px;
    transition: all 0.2s ease;
    white-space: nowrap;
    font-family: "Roboto","Arial",sans-serif;
    box-sizing: border-box;
  `;
  
  // Add touch feedback shape inside like YouTube buttons
  const touchFeedback = document.createElement('div');
  touchFeedback.className = 'yt-spec-touch-feedback-shape__fill';
  touchFeedback.style.cssText = `
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    border-radius: 18px;
    pointer-events: none;
  `;
  
  buttonWrapper.style.cssText = `
    position: relative;
    display: inline-block;
    margin-right: 8px;
  `;
  
  buttonWrapper.appendChild(touchFeedback);
  buttonWrapper.appendChild(button);
  
  // Make button position relative so touch feedback is positioned correctly
  button.style.position = 'relative';
  button.style.zIndex = '1';
  
  // Hover effects
  buttonWrapper.addEventListener('mouseenter', () => {
    button.style.opacity = '0.85';
  });
  
  buttonWrapper.addEventListener('mouseleave', () => {
    button.style.opacity = '1';
  });
  
  // Click handler
  buttonWrapper.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    
    const videoUrl = getYouTubeVideoUrl();
    const videoTitle = getYouTubeVideoTitle();
    
    if (videoUrl) {
      // Extract video ID from URL
      const videoId = extractVideoId(videoUrl);
      
      if (videoId) {
        console.log('[CLIPFORGE CONTENT] Button clicked, opening ClipForge webapp with videoID:', videoId);
        
        // Open webapp upload page with YouTube video ID as query parameter
        const webappUrl = 'https://clippr.site/upload';
        const params = new URLSearchParams({
          videoID: videoId
        });
        
        const fullUrl = `${webappUrl}?${params.toString()}`;
        console.log('[CLIPFORGE CONTENT] Opening:', fullUrl);
        
        // Open in new tab
        window.open(fullUrl, '_blank');
      } else {
        console.warn('[CLIPFORGE CONTENT] Could not extract video ID from URL');
        alert('Please navigate to a valid YouTube video page to use ClipForge');
      }
    } else {
      console.warn('[CLIPFORGE CONTENT] No video URL found');
      alert('Please navigate to a YouTube video page to use ClipForge');
    }
  });
  
  return buttonWrapper;
}

// Function to inject button into YouTube page
function injectClipForgeButton() {
  console.log('[CLIPFORGE CONTENT] Attempting to inject button...');
  
  // Skip if not on a video page
  if (!getYouTubeVideoUrl()) {
    console.log('[CLIPFORGE CONTENT] Not on a video page, skipping injection');
    return;
  }
  
  // Check if button already exists
  if (document.querySelector('#clippr-button-shape, .clippr-btn')) {
    console.log('[CLIPFORGE CONTENT] Button already exists');
    return;
  }
  
  // Strategy 1: Find #top-level-buttons-computed directly (most reliable)
  let buttonContainer = document.querySelector('#top-level-buttons-computed');
  
  if (buttonContainer) {
    console.log('[CLIPFORGE CONTENT] Found #top-level-buttons-computed');
  } else {
    // Strategy 2: Find via touch-feedback elements
    const touchFeedbackElements = document.querySelectorAll('.yt-spec-touch-feedback-shape__fill');
    console.log(`[CLIPFORGE CONTENT] Found ${touchFeedbackElements.length} touch-feedback elements`);
    
    if (touchFeedbackElements.length > 0) {
      // Find the first touch-feedback element (usually in the like button area)
      const firstTouchFeedback = touchFeedbackElements[0];
      
      // Walk up to find the button container
      let parent = firstTouchFeedback.parentElement;
      let depth = 0;
      
      while (parent && depth < 20) {
        // Look for the container that holds all the action buttons
        if (parent.id === 'top-level-buttons-computed' ||
            parent.id === 'menu-container' ||
            parent.tagName === 'YTD-MENU-RENDERER' ||
            (parent.querySelectorAll('.yt-spec-touch-feedback-shape__fill').length >= 2 &&
             parent.querySelector('yt-button-shape'))) {
          buttonContainer = parent;
          console.log('[CLIPFORGE CONTENT] Found button container via touch-feedback:', parent.tagName, parent.id);
          break;
        }
        parent = parent.parentElement;
        depth++;
      }
    }
  }
  
  // Strategy 3: Find ytd-menu-renderer
  if (!buttonContainer) {
    const menuRenderer = document.querySelector('ytd-menu-renderer');
    if (menuRenderer) {
      // Look for the container inside menu-renderer
      buttonContainer = menuRenderer.querySelector('#top-level-buttons-computed') || 
                       menuRenderer.querySelector('#menu-container') ||
                       menuRenderer;
      console.log('[CLIPFORGE CONTENT] Found ytd-menu-renderer');
    }
  }
  
  // Strategy 4: Find watch metadata and look for buttons inside
  if (!buttonContainer) {
    const watchMetadata = document.querySelector('ytd-watch-metadata');
    if (watchMetadata) {
      buttonContainer = watchMetadata.querySelector('#top-level-buttons-computed') ||
                       watchMetadata.querySelector('#menu-container') ||
                       watchMetadata.querySelector('ytd-menu-renderer');
      console.log('[CLIPFORGE CONTENT] Found via watch-metadata');
    }
  }
  
  if (!buttonContainer) {
    console.warn('[CLIPFORGE CONTENT] ❌ Could not find button container');
    console.warn('[CLIPFORGE CONTENT] Available elements:', {
      hasTopButtons: !!document.querySelector('#top-level-buttons-computed'),
      hasMenuRenderer: !!document.querySelector('ytd-menu-renderer'),
      hasWatchMetadata: !!document.querySelector('ytd-watch-metadata'),
      touchFeedbackCount: document.querySelectorAll('.yt-spec-touch-feedback-shape__fill').length
    });
    return;
  }
  
  console.log('[CLIPFORGE CONTENT] Using container:', buttonContainer.tagName, buttonContainer.id || buttonContainer.className);
  
  // Find the first button-shape (like button) to insert before
  const firstButtonShape = buttonContainer.querySelector('yt-button-shape');
  
  if (firstButtonShape && firstButtonShape.parentElement) {
    const button = createClipForgeButton();
    // Insert before the first button (left side)
    firstButtonShape.parentElement.insertBefore(button, firstButtonShape);
    console.log('[CLIPFORGE CONTENT] ✅ Button injected on left side next to like button!');
  } else if (buttonContainer.firstChild) {
    // Fallback: insert at the beginning of container
    const button = createClipForgeButton();
    buttonContainer.insertBefore(button, buttonContainer.firstChild);
    console.log('[CLIPFORGE CONTENT] ✅ Button injected at start of container');
  } else {
    // Last resort: append to container
    const button = createClipForgeButton();
    buttonContainer.appendChild(button);
    console.log('[CLIPFORGE CONTENT] ✅ Button appended to container');
  }
}

// Run injection with multiple attempts and better timing
function attemptInjection() {
  const maxAttempts = 10;
  let attempts = 0;
  
  const tryInject = () => {
    attempts++;
    console.log(`[CLIPFORGE CONTENT] Injection attempt ${attempts}/${maxAttempts}`);
    
    if (document.querySelector('#clippr-button-shape, .clippr-btn')) {
      console.log('[CLIPFORGE CONTENT] Button already exists, stopping attempts');
      return;
    }
    
    injectClipForgeButton();
    
    if (attempts < maxAttempts && !document.querySelector('#clippr-button-shape, .clippr-btn')) {
      setTimeout(tryInject, 1000); // Try again in 1 second
    }
  };
  
  // Start after initial delay
  setTimeout(tryInject, 500);
}

// Run injection when page loads
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', attemptInjection);
} else {
  attemptInjection();
}

// Also listen for YouTube's dynamic page updates (SPA navigation)
let lastUrl = location.href;
const urlObserver = new MutationObserver(() => {
  const url = location.href;
  if (url !== lastUrl) {
    lastUrl = url;
    console.log('[CLIPFORGE CONTENT] URL changed, re-injecting...');
    // Remove old button if exists
    const oldButton = document.querySelector('.clippr-btn');
    if (oldButton) {
      oldButton.remove();
    }
    setTimeout(attemptInjection, 1000);
  }
});

urlObserver.observe(document, { subtree: true, childList: true });

// Also watch for DOM changes in case YouTube loads content dynamically
const domObserver = new MutationObserver((mutations) => {
  if (!document.querySelector('#clippr-button-shape, .clippr-btn') && getYouTubeVideoUrl()) {
    // Check if relevant elements were added
    for (const mutation of mutations) {
      if (mutation.addedNodes.length > 0) {
        for (const node of mutation.addedNodes) {
          if (node.nodeType === 1) { // Element node
            if (node.matches && (
              node.matches('#top-level-buttons-computed') ||
              node.matches('ytd-menu-renderer') ||
              node.matches('yt-button-shape') ||
              node.querySelector('#top-level-buttons-computed') ||
              node.querySelector('ytd-menu-renderer') ||
              node.querySelector('.yt-spec-touch-feedback-shape__fill')
            )) {
              console.log('[CLIPFORGE CONTENT] Relevant element added, attempting injection...');
              setTimeout(injectClipForgeButton, 500);
              break;
            }
          }
        }
      }
    }
  }
});

if (document.body || document.documentElement) {
  domObserver.observe(document.body || document.documentElement, {
    childList: true,
    subtree: true
  });
}

