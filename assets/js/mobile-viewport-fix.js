/**
 * Mobile Viewport Fix
 * 
 * This script fixes common mobile viewport issues including:
 * - iOS Safari viewport height issues
 * - Safe area insets for notched devices
 * - Address bar hiding/showing adjustments
 * - Disabling unwanted zooming/scaling
 */

(function() {
    console.log('📱 Initializing mobile viewport fix...');
    
    // Detect mobile devices
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    const isAndroid = /Android/.test(navigator.userAgent);
    
    if (!isMobile) {
        console.log('🖥️ Not a mobile device, skipping viewport fixes');
        return;
    }
    
    console.log(`📱 Device detected: ${isIOS ? 'iOS' : isAndroid ? 'Android' : 'Other mobile'}`);
    
    // Fix viewport height issues on iOS
    function fixIOSViewportHeight() {
        // Handle iOS-specific viewport height issues
        if (isIOS) {
            console.log('🍎 Applying iOS viewport height fix');
            
            // Set initial viewport height
            const viewportHeight = window.innerHeight;
            document.documentElement.style.setProperty('--vh', `${viewportHeight * 0.01}px`);
            
            // Update on resize and orientation change
            window.addEventListener('resize', () => {
                const newViewportHeight = window.innerHeight;
                document.documentElement.style.setProperty('--vh', `${newViewportHeight * 0.01}px`);
            });
            
            // Add CSS variables for safe areas
            document.documentElement.style.setProperty('--safe-area-inset-top', 'env(safe-area-inset-top)');
            document.documentElement.style.setProperty('--safe-area-inset-bottom', 'env(safe-area-inset-bottom)');
            document.documentElement.style.setProperty('--safe-area-inset-left', 'env(safe-area-inset-left)');
            document.documentElement.style.setProperty('--safe-area-inset-right', 'env(safe-area-inset-right)');
        }
    }
    
    // Fix double-tap to zoom issues
    function fixDoubleTapZoom() {
        console.log('👆 Applying double-tap zoom fix');
        
        // Add empty onclick handlers to common interactive elements
        // This prevents the default double-tap zoom behavior on iOS
        const interactiveElements = document.querySelectorAll('a, button, input, select, textarea');
        interactiveElements.forEach(el => {
            if (!el.onclick) {
                el.onclick = () => {};
            }
        });
        
        // Add touch event listeners to handle double-tap
        let lastTap = 0;
        document.addEventListener('touchend', (e) => {
            const currentTime = new Date().getTime();
            const tapLength = currentTime - lastTap;
            if (tapLength < 300 && tapLength > 0) {
                e.preventDefault();
            }
            lastTap = currentTime;
        });
    }
    
    // Prevent unwanted scrolling/scaling
    function preventUnwantedInteractions() {
        console.log('🔒 Applying interaction constraints for mobile');
        
        // Prevent pinch zoom
        document.addEventListener('gesturestart', (e) => {
            e.preventDefault();
        });
        
        // Prevent pull-to-refresh on mobile browsers
        let startY;
        document.addEventListener('touchstart', (e) => {
            startY = e.touches[0].clientY;
        }, { passive: false });
        
        document.addEventListener('touchmove', (e) => {
            const y = e.touches[0].clientY;
            // Prevent pull-to-refresh only when at the top of the page
            if (document.scrollingElement.scrollTop === 0 && y > startY) {
                e.preventDefault();
            }
        }, { passive: false });
    }
    
    // Apply viewport fixes based on platform
    function applyViewportFixes() {
        // Apply common fixes
        fixIOSViewportHeight();
        fixDoubleTapZoom();
        
        // Only apply strict prevention on apps, not on websites
        // Detect if app is in standalone mode (installed on home screen)
        const isStandalone = window.navigator.standalone || 
                            window.matchMedia('(display-mode: standalone)').matches;
                            
        if (isStandalone) {
            console.log('📱 Running in standalone mode, applying stricter fixes');
            preventUnwantedInteractions();
        }
        
        // Add body class for platform-specific styling
        document.body.classList.add(isIOS ? 'ios-device' : 'android-device');
        document.body.classList.add('mobile-device');
        
        if (isStandalone) {
            document.body.classList.add('standalone-mode');
        }
        
        console.log('✅ Mobile viewport fixes applied');
    }
    
    // Initialize fixes when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', applyViewportFixes);
    } else {
        applyViewportFixes();
    }
})();