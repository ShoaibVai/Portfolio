// Main JavaScript for Game-themed Portfolio

// DOM Elements
const titleScreen = document.getElementById('title-screen');
const loadingScreen = document.getElementById('loading-screen');
const navToggle = document.getElementById('nav-toggle');
const navMenu = document.getElementById('nav-menu');
const navLinks = document.querySelectorAll('.nav-link');
const mainNavigation = document.getElementById('main-navigation');
const toggleThemeButton = document.getElementById('toggle-theme');
const toggleSoundButton = document.getElementById('toggle-sound');
const backgroundMusic = document.getElementById('background-music');
const contactForm = document.getElementById('contact-form');
const sections = document.querySelectorAll('.game-section');

// State
let soundEnabled = true;
let currentTheme = localStorage.getItem('theme') || 'light';
let loadingProgress = 0;
let assets = [];
let currentSection = null;
let musicStarted = false;

// Initialize the portfolio
document.addEventListener('DOMContentLoaded', () => {
    // Apply saved theme
    document.body.setAttribute('data-theme', currentTheme);
    updateThemeIcon();
    initProjectsShowcase();
    
    // Initialize sound preference
    const savedSoundPreference = localStorage.getItem('soundEnabled');
    if (savedSoundPreference !== null) {
        soundEnabled = savedSoundPreference === 'true';
    }
    updateSoundIcon();
    if (window.SwarmSFX) {
        window.SwarmSFX.setMuted(!soundEnabled);
    }
    if (backgroundMusic) {
        // Start muted (autoplay) but if user had sound enabled previously, unmute after interaction or toggle
        backgroundMusic.muted = true;
        console.debug('Background music initialized:', {
            src: backgroundMusic.src,
            muted: backgroundMusic.muted,
            autoplay: backgroundMusic.autoplay,
            loop: backgroundMusic.loop,
            soundEnabled: soundEnabled
        });
        if (!soundEnabled) {
            // keep muted
        }
    }
    
    // Start background music automatically if sound is enabled
    if (soundEnabled && backgroundMusic) {
        console.debug('Attempting to start background music...', { soundEnabled, musicStarted });
        // Add a small delay to ensure the audio element is ready
        setTimeout(() => {
            console.debug('Background music element:', backgroundMusic, 'Muted:', backgroundMusic.muted);
            backgroundMusic.play().then(() => {
                musicStarted = true;
                // If it started muted due to autoplay policy, keep muted until user interaction
                console.debug('Background music started automatically');
            }).catch(e => {
                console.debug('Auto-play prevented by browser, will start on first user interaction:', e);
                // Add event listener for first user interaction
                addDeferredAudioStartHandlers();
            });
        }, 500);
    }
    
    // Launch Autonomous Cursor Swarm + Blueprint Skeleton Hydration
    if (window.PortfolioSwarm && typeof window.PortfolioSwarm.run === 'function') {
        window.PortfolioSwarm.run();
    } else {
        completeLoading();
    }
    
    // Create anchored decorations after page loads
    setTimeout(createAnchoredDecorations, 1000);
    
    // Navigation functionality
    setupNavigation();
    
    // Theme toggle
    if (toggleThemeButton) {
        toggleThemeButton.addEventListener('click', toggleTheme);
        // Pre-generate the dissolve mask frames on idle so every toggle
        // starts instantly.
        if (window.ThemeTransition && window.ThemeTransition.prewarm) {
            window.ThemeTransition.prewarm({
                button: toggleThemeButton,
                duration: 1000,
                blockSize: 12,
                chaos: 0.4
            });
        }
    }
    
    // Sound toggle
    if (toggleSoundButton) {
        toggleSoundButton.addEventListener('click', toggleSound);
    }

    // Text size toggle (accessibility)
    
    // Navigation scroll effect
    setupNavigationScrollEffect();
    
    // Contact form submission
    if (contactForm) {
        contactForm.addEventListener('submit', handleContactFormSubmit);
    }
    
    // Add hover sound to buttons
    addHoverSoundToButtons();
    
    // Initialize EmailJS
    if (typeof emailjs !== 'undefined') {
        emailjs.init('nju6MOa-L6VA2UZ7Y');
    } else {
        window.addEventListener('load', () => {
            if (typeof emailjs !== 'undefined') emailjs.init('nju6MOa-L6VA2UZ7Y');
        });
    }
    
    // Set up intersection observers for scroll animations
    setupScrollAnimations();

    // Initialize avatar audio visualizer
    initAvatarVisualizer();
});

// text-size toggle removed - font baseline is responsive via root font-size clamp

// Preload assets
function preloadAssets() {
    // Gather all assets to preload
    const images = [
        'assets/images/avatar1.png',
        'assets/images/avatar-small.png',
        'assets/images/logo.png'
    ];
    
    // Only preload sounds that actually exist in the repo
    const sounds = [
        'assets/sounds/Pixelated Dreams.mp3'
    ];
    
    assets = [...images, ...sounds];
    const totalAssets = assets.length;
    let loadedAssets = 0;
    
    // Update loading bar as assets load
    assets.forEach(asset => {
        const element = asset.endsWith('.mp3') ? new Audio() : new Image();
        
        element.onload = element.oncanplaythrough = () => {
            loadedAssets++;
            loadingProgress = (loadedAssets / totalAssets) * 100;
            updateLoadingBar();
            
            if (loadedAssets === totalAssets) {
                setTimeout(completeLoading, 500);
            }
        };
        
        element.onerror = () => {
            loadedAssets++;
            console.warn(`Failed to load asset: ${asset}`);
            
            if (loadedAssets === totalAssets) {
                setTimeout(completeLoading, 500);
            }
        };
        
        if (asset.endsWith('.mp3')) {
            element.src = asset;
        } else {
            element.src = asset;
        }
    });
    
    // Fallback in case some assets don't load
    setTimeout(completeLoading, 5000);
}

// Update the loading progress bar
function updateLoadingBar() {
    const progressBar = document.querySelector('.loading-progress');
    if (progressBar) progressBar.style.width = `${loadingProgress}%`;
}

// Complete the loading process
function completeLoading() {
    const progressBar = document.querySelector('.loading-progress');
    if (progressBar) progressBar.style.width = '100%';
    if (loadingScreen) {
        loadingScreen.style.opacity = '0';
        loadingScreen.style.display = 'none';
    }
    if (titleScreen) {
        titleScreen.classList.add('active');
    }
}

// Start the game (scroll to about section & trigger Swarm + SwarmSFX unlock)
function startGame() {
    playSound('start-sound');
    if (window.SwarmSFX) {
        window.SwarmSFX.setMuted(!soundEnabled);
        window.SwarmSFX.unlock();
    }
    if (window.PortfolioSwarm && typeof window.PortfolioSwarm.run === 'function') {
        window.PortfolioSwarm.run({ forceFull: true });
    }
    // Smooth scroll to first content section; fallback to #skills if #about doesn't exist
    const target = document.getElementById('about') || document.getElementById('skills');
    if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
    }
}

// Add specific animations for each section
function animateSectionEntrance(sectionId) {
    switch (sectionId) {
        case 'about':
            animateElement('.character-avatar', 'slide-in-left');
            animateElement('.character-info h3', 'slide-in-right', 200);
            animateElement('.character-class', 'slide-in-right', 300);
            animateElement('.character-stats', 'fade-in', 400);
            animateElement('.character-bio', 'fade-in', 600);
            break;
            
        case 'skills':
            const categories = document.querySelectorAll('.skill-category');
            categories.forEach((category, index) => {
                category.classList.add('slide-in-bottom', `delay-${index * 200}`);
            });
            break;
            
        case 'projects':
            const projects = document.querySelectorAll('.project-card');
            projects.forEach((project, index) => {
                project.classList.add('fade-in', `delay-${index * 200}`);
            });
            break;
            
        case 'achievements':
            const achievements = document.querySelectorAll('.achievement-card');
            achievements.forEach((achievement, index) => {
                achievement.classList.add('slide-in-right', `delay-${index * 150}`);
            });
            break;
            
        case 'experience':
            const timelineItems = document.querySelectorAll('.timeline-item');
            timelineItems.forEach((item, index) => {
                item.classList.add('slide-in-left', `delay-${index * 200}`);
            });
            break;
            
        case 'contact':
            animateElement('.dialogue-box', 'slide-in-left');
            animateElement('.contact-form', 'slide-in-right', 300);
            break;
    }
}

// Helper to animate an element
function animateElement(selector, animationClass, delay = 0) {
    const element = document.querySelector(selector);
    if (element) {
        setTimeout(() => {
            element.classList.add(animationClass);
        }, delay);
    }
}

// Toggle theme between light and dark (8-bit View Transition reveal)
function toggleTheme() {
    const nextTheme = currentTheme === 'light' ? 'dark' : 'light';
    const applyTheme = () => {
        currentTheme = nextTheme;
        document.body.setAttribute('data-theme', currentTheme);
        localStorage.setItem('theme', currentTheme);
        updateThemeIcon();
    };

    playSound('click-sound');

    if (window.ThemeTransition && typeof window.ThemeTransition.run === 'function') {
        // Chaotic 8-bit pixel dissolve expanding from the toggle button.
        window.ThemeTransition.run(applyTheme, {
            button: toggleThemeButton,
            duration: 1000,    // slower crawl, eased pacing
            mode: 'dissolve',  // pixel takeover radiating from the button; 'expand' = geometric wipe
            variant: 'square', // used only by mode: 'expand'
            blockSize: 12,     // px per 8-bit block (smaller = finer grain)
            chaos: 0.4         // frontier raggedness: 0 = clean ring, 1 = fully random
        });
    } else {
        // Fallback: no View Transitions API / module not loaded yet.
        applyTheme();
    }
}

const PIXEL_ICONS = {
    sun: '<svg viewBox="0 0 16 16" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true"><rect x="7" y="1" width="2" height="2"/><rect x="7" y="13" width="2" height="2"/><rect x="1" y="7" width="2" height="2"/><rect x="13" y="7" width="2" height="2"/><rect x="3" y="3" width="2" height="2"/><rect x="11" y="3" width="2" height="2"/><rect x="3" y="11" width="2" height="2"/><rect x="11" y="11" width="2" height="2"/><rect x="5" y="5" width="6" height="6"/></svg>',
    moon: '<svg viewBox="0 0 16 16" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true"><rect x="6" y="2" width="4" height="2"/><rect x="4" y="4" width="4" height="2"/><rect x="3" y="6" width="3" height="4"/><rect x="4" y="10" width="4" height="2"/><rect x="6" y="12" width="6" height="2"/><rect x="10" y="10" width="3" height="2"/><rect x="11" y="3" width="2" height="2"/><rect x="13" y="6" width="1" height="1"/></svg>',
    soundOn: '<svg viewBox="0 0 16 16" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true"><rect x="2" y="6" width="3" height="4"/><rect x="5" y="4" width="2" height="8"/><rect x="7" y="2" width="2" height="12"/><rect x="11" y="5" width="1" height="6"/><rect x="13" y="3" width="1" height="10"/></svg>',
    soundMute: '<svg viewBox="0 0 16 16" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true"><rect x="2" y="6" width="3" height="4"/><rect x="5" y="4" width="2" height="8"/><rect x="7" y="2" width="2" height="12"/><rect x="11" y="5" width="1" height="2"/><rect x="14" y="5" width="1" height="2"/><rect x="12" y="7" width="2" height="2"/><rect x="11" y="9" width="1" height="2"/><rect x="14" y="9" width="1" height="2"/></svg>'
};

// Update the theme toggle icon
function updateThemeIcon() {
    if (!toggleThemeButton) return;
    if (currentTheme === 'light') {
        toggleThemeButton.innerHTML = PIXEL_ICONS.sun;
        toggleThemeButton.setAttribute('aria-pressed', 'false');
    } else {
        toggleThemeButton.innerHTML = PIXEL_ICONS.moon;
        toggleThemeButton.setAttribute('aria-pressed', 'true');
    }
}

// Toggle sound on/off
function toggleSound() {
    console.debug('Toggle sound clicked. Current state:', { soundEnabled, musicStarted });
    soundEnabled = !soundEnabled;
    updateSoundIcon();
    if (window.SwarmSFX) {
        window.SwarmSFX.setMuted(!soundEnabled);
        if (soundEnabled) window.SwarmSFX.unlock();
    }
    
    if (soundEnabled) {
        playSound('click-sound');
        // Start background music if not already started
            if (!musicStarted && backgroundMusic) {
                console.debug('Starting background music via toggle...');
            backgroundMusic.muted = false;
            backgroundMusic.play().then(() => {
                musicStarted = true;
                    console.debug('BGM started via sound toggle');
            }).catch(e => console.debug('BGM play failed:', e));
        } else if (backgroundMusic) {
            console.debug('Resuming background music via toggle...');
            backgroundMusic.muted = false;
            if (backgroundMusic.paused) {
                    backgroundMusic.play().catch(e => console.debug('BGM resume failed:', e));
            }
        }
    } else {
        // Pause background music
        if (backgroundMusic) {
            console.debug('Pausing background music via toggle...');
            backgroundMusic.pause();
        }
    }
    
    // Store preference
    localStorage.setItem('soundEnabled', soundEnabled);
}

// Start music on first user interaction (fallback for autoplay restrictions)
function startMusicOnFirstInteraction() {
    console.debug('First interaction handler triggered', { soundEnabled, musicStarted });
    if (soundEnabled && backgroundMusic && !musicStarted) {
           console.debug('Attempting to start music on first interaction...');
        backgroundMusic.muted = false; // unmute first
        backgroundMusic.play().then(() => {
            musicStarted = true;
              console.debug('Background music started on first user interaction');
        }).catch(e => {
              console.debug('Failed to start background music:', e);
        });
    } else if (soundEnabled && backgroundMusic && musicStarted && backgroundMusic.muted) {
        // Music already started but muted, just unmute
        backgroundMusic.muted = false;
           console.debug('Background music unmuted on first interaction');
    }
}

// Attach one-time handlers to attempt starting audio (and later visualizer context)
function addDeferredAudioStartHandlers() {
    const handlers = ['click', 'keydown', 'touchstart'];
    handlers.forEach(evt => {
        document.addEventListener(evt, startMusicOnFirstInteraction, { once: true, passive: true });
    });
}

// Update the sound toggle icon
function updateSoundIcon() {
    if (!toggleSoundButton) return;
    if (soundEnabled) {
        toggleSoundButton.innerHTML = PIXEL_ICONS.soundOn;
        toggleSoundButton.setAttribute('aria-pressed', 'true');
    } else {
        toggleSoundButton.innerHTML = PIXEL_ICONS.soundMute;
        toggleSoundButton.setAttribute('aria-pressed', 'false');
    }
}

// Play a sound if sound is enabled
function playSound(soundId) {
    if (soundEnabled) {
        const sound = document.getElementById(soundId);
        if (sound) {
            sound.currentTime = 0;
            sound.play().catch(error => {
                console.warn('Audio playback was prevented:', error);
            });
        }
    }
}

// Add hover sound effect to interactive elements
function addHoverSoundToButtons() {
    const interactiveElements = document.querySelectorAll('.game-button, .menu-button, .back-button, .dialogue-option, .nav-link, .nav-toggle');
    
    interactiveElements.forEach(element => {
        element.addEventListener('mouseenter', () => {
            playSound('hover-sound');
        });
    });
}

// Handle contact form submission
function handleContactFormSubmit(event) {
    event.preventDefault();
    
    const nameInput = document.getElementById('name');
    const emailInput = document.getElementById('email');
    const messageInput = document.getElementById('message');
    
    if (!nameInput.value || !emailInput.value || !messageInput.value) {
        alert('Please fill in all fields');
        return;
    }
    
    playSound('click-sound');
    
    emailjs.send('service_uqc89hm', 'template_e73u9a5', {
        name: nameInput.value,
        email: emailInput.value,
        message: messageInput.value
    })
    .then(function(response) {
        console.log('EmailJS SUCCESS!', response.status, response.text);
        const escapedName = nameInput.value.replace(/</g, '&lt;').replace(/>/g, '&gt;');
        contactForm.innerHTML = `
            <div class="success-message">
                <h3>Message Sent!</h3>
                <p>Thank you for your message, ${escapedName}. I'll get back to you soon!</p>
                <button type="button" class="game-button" onclick="showSection('main-menu')">Return to Menu</button>
            </div>
        `;
        const successMessage = document.querySelector('.success-message');
        if (successMessage) {
            successMessage.classList.add('fade-in');
        }
    }, function(error) {
        console.error('EmailJS FAILED...', error);
        alert('Failed to send message. Error: ' + JSON.stringify(error));
    });
}



// Set up intersection observers for scroll animations
function setupScrollAnimations() {
    const elementsToAnimate = document.querySelectorAll('[data-animation="hidden"]');
    
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.setAttribute('data-animation', 'visible');
                observer.unobserve(entry.target);
            }
        });
    }, {
        threshold: 0.1
    });
    
    elementsToAnimate.forEach(element => {
        observer.observe(element);
    });
}

// Handle keyboard navigation
document.addEventListener('keydown', (event) => {
    const activeElement = document.activeElement;
    if (activeElement && (activeElement.tagName === 'INPUT' || activeElement.tagName === 'TEXTAREA' || activeElement.isContentEditable)) {
        return;
    }

    // Only handle keyboard navigation in the main menu
    if (currentSection === 'main-menu') {
        const menuItems = document.querySelectorAll('.menu-button');
        let currentFocus = -1;
        
        // Find currently focused item
        menuItems.forEach((item, index) => {
            if (document.activeElement === item) {
                currentFocus = index;
            }
        });
        
        // Up arrow
        if (event.key === 'ArrowUp') {
            event.preventDefault();
            if (currentFocus > 0) {
                menuItems[currentFocus - 1].focus();
                playSound('hover-sound');
            } else {
                menuItems[menuItems.length - 1].focus();
                playSound('hover-sound');
            }
        }
        
        // Down arrow
        if (event.key === 'ArrowDown') {
            event.preventDefault();
            if (currentFocus < menuItems.length - 1) {
                menuItems[currentFocus + 1].focus();
                playSound('hover-sound');
            } else {
                menuItems[0].focus();
                playSound('hover-sound');
            }
        }
        
        // Enter
        if (event.key === 'Enter' && currentFocus !== -1) {
            event.preventDefault();
            menuItems[currentFocus].click();
        }
    }
});

// Handle window resize
window.addEventListener('resize', () => {
    // Check if custom cursor should be enabled/disabled
    const cursor = document.querySelector('.custom-cursor');
    
    if (window.innerWidth <= 768 && cursor) {
        cursor.style.display = 'none';
    } else if (window.innerWidth > 768 && cursor) {
        cursor.style.display = 'block';
    }
});

// Initialize side note toggle and persistence
function initSideNoteToggle() {
    const sideNote = document.querySelector('.side-note');
    const toggleBtn = document.querySelector('.side-note-toggle');
    if (!sideNote || !toggleBtn) return;

    // Restore state
    const saved = localStorage.getItem('sideNoteMinimized');
    const isMinimized = saved === 'true';
    if (isMinimized) {
        sideNote.classList.add('minimized');
        toggleBtn.setAttribute('aria-expanded', 'false');
        const icon = toggleBtn.querySelector('i');
    if (icon) icon.className = 'fas fa-plus';
    toggleBtn.title = 'Expand';
    toggleBtn.setAttribute('aria-label', 'Expand note');
    }

    toggleBtn.addEventListener('click', () => {
        const nowMin = !sideNote.classList.contains('minimized');
        sideNote.classList.toggle('minimized');
        localStorage.setItem('sideNoteMinimized', String(nowMin));
        toggleBtn.setAttribute('aria-expanded', String(!nowMin));
        const icon = toggleBtn.querySelector('i');
    if (icon) icon.className = nowMin ? 'fas fa-plus' : 'fas fa-minus';
    toggleBtn.title = nowMin ? 'Expand' : 'Minimize';
    toggleBtn.setAttribute('aria-label', nowMin ? 'Expand note' : 'Minimize note');
        playSound('click-sound');
    });
}

// Countdown and auto-hide for side note
(function setupSideNoteTimer(){
    const sideNote = document.querySelector('.side-note');
    const timerBar = document.getElementById('side-note-timer-bar');
    if (!sideNote || !timerBar) return;

    const DURATION_MS = 20000; // 20 seconds
    let timeoutId = null;
    let startTime = null;

    function startTimer() {
        // Reset classes
        sideNote.classList.remove('hidden');
        timerBar.style.width = '100%';
        startTime = performance.now();

        // Animate via requestAnimationFrame for smoothness
        function tick(now) {
            const elapsed = now - startTime;
            const ratio = Math.min(1, elapsed / DURATION_MS);
            timerBar.style.width = `${(1 - ratio) * 100}%`;

            if (ratio < 1) {
                requestAnimationFrame(tick);
            } else {
                // hide bubble
                sideNote.classList.add('hidden');
                // clear minimized state so toggle reflects collapsed
                sideNote.classList.add('minimized');
                const toggleBtn = sideNote.querySelector('.side-note-toggle');
                if (toggleBtn) {
                    toggleBtn.setAttribute('aria-expanded', 'false');
                    const icon = toggleBtn.querySelector('i');
                    if (icon) icon.className = 'fas fa-plus';
                }
            }
        }

        requestAnimationFrame(tick);

        // Also ensure a hard timeout in case rAF stalls
        clearTimeout(timeoutId);
        timeoutId = setTimeout(() => {
            sideNote.classList.add('hidden');
        }, DURATION_MS + 500);
    }

    // Start only if not minimized at load
    const persisted = localStorage.getItem('sideNoteMinimized');
    if (persisted !== 'true') {
        // small delay so user sees it after page animations
        setTimeout(startTimer, 700);
    }

    // If user toggles open, restart the timer
    const toggleBtn = sideNote.querySelector('.side-note-toggle');
    if (toggleBtn) {
        toggleBtn.addEventListener('click', () => {
            const isNowMin = sideNote.classList.contains('minimized');
            if (!isNowMin) {
                // opened, restart timer
                startTimer();
                sideNote.classList.remove('hidden');
                // also remove minimized flag in storage
                localStorage.setItem('sideNoteMinimized', 'false');
            } else {
                // user minimized, stop timers
                clearTimeout(timeoutId);
                timerBar.style.width = '100%';
            }
        });
    }
})();

// Create anchored decorative elements
function createAnchoredDecorations() {
    // PNG images for floating decorations
    // Only include PNG images that actually exist in the confetti folder
    const pngImages = [
        'assets/images/confetti-images/1.png',
        'assets/images/confetti-images/3.png',
        'assets/images/confetti-images/4.png',
        'assets/images/confetti-images/5.png',
        'assets/images/confetti-images/6.png',
        'assets/images/confetti-images/7.png',
        'assets/images/confetti-images/10.png'
    ];
    
    // GIF images for static decorations
    const gifImages = [
        'assets/images/confetti-images/1.gif',
        'assets/images/confetti-images/2.gif',
        'assets/images/confetti-images/3.gif',
        'assets/images/confetti-images/4.gif',
        'assets/images/confetti-images/5.gif',
        'assets/images/confetti-images/6.gif',
        'assets/images/confetti-images/7.gif',
        'assets/images/confetti-images/8.gif',
        'assets/images/confetti-images/9.gif',
        'assets/images/confetti-images/10.gif',
        'assets/images/confetti-images/11.gif',
        'assets/images/confetti-images/12.gif',
        'assets/images/confetti-images/13.gif',
        'assets/images/confetti-images/14.gif',
        'assets/images/confetti-images/15.gif'
    ];
    
    // Get all sections to anchor decorations to (plus the hero header)
    const sections = document.querySelectorAll('.game-section, header.main-header');
    const variants = ['variant-1', 'variant-2', 'variant-3', 'variant-4'];
    const sizes = ['size-small', 'size-small', 'size-medium', 'size-medium', 'size-large'];

    // Random helper
    const rand = (min, max) => Math.random() * (max - min) + min;
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

    // Pick a scattered point inside the section: best-of-N sampling keeps a
    // minimum distance between pieces so nothing clumps together
    const placed = [];
    function scatteredPosition(axisMax) {
        let best = null, bestDist = -1;
        for (let attempt = 0; attempt < 6; attempt++) {
            const x = rand(2, axisMax);
            const y = rand(3, 87);
            let minDist = Infinity;
            placed.forEach(p => {
                const d = Math.hypot(p.x - x, p.y - y);
                if (d < minDist) minDist = d;
            });
            if (minDist > bestDist) { bestDist = minDist; best = { x, y }; }
        }
        placed.push(best);
        return best;
    }

    sections.forEach((section, sectionIndex) => {
        // Make section position relative for absolute positioning of decorations
        if (getComputedStyle(section).position === 'static') {
            section.style.position = 'relative';
        }

        placed.length = 0; // reset placement grid per section

        // Add 4-6 PNG decorations per section (animated), scattered across the section
        const pngCount = Math.floor(Math.random() * 3) + 4; // 4-6 decorations
        for (let i = 0; i < pngCount; i++) {
            const decoration = document.createElement('div');
            decoration.className = 'anchored-decoration animated';

            // Random PNG image
            decoration.style.backgroundImage = `url('${pick(pngImages)}')`;

            // Random variant and size (weighted small/medium for balance)
            decoration.classList.add(pick(variants), pick(sizes));

            // Scattered position within the section
            const pos = scatteredPosition(92);
            decoration.style.left = pos.x + '%';
            decoration.style.top = pos.y + '%';

            // Aesthetic touches: random rotation and opacity
            decoration.style.setProperty('--dec-rot', rand(-24, 24).toFixed(1) + 'deg');
            decoration.style.opacity = rand(0.45, 0.8).toFixed(2);

            section.appendChild(decoration);
        }

        // Add 2-3 GIF decorations per section (static), scattered too
        const gifCount = Math.floor(Math.random() * 2) + 2; // 2-3 decorations
        for (let i = 0; i < gifCount; i++) {
            const decoration = document.createElement('div');
            decoration.className = 'anchored-decoration static';

            // Random GIF image
            decoration.style.backgroundImage = `url('${pick(gifImages)}')`;

            // Random size (no animation variant needed for static)
            decoration.classList.add(pick(sizes));

            // Scattered position within the section (shares placement grid with PNGs)
            const pos = scatteredPosition(88);
            decoration.style.right = pos.x + '%';
            decoration.style.bottom = pos.y + '%';

            // Static ones can carry a fixed rotation directly
            decoration.style.transform = `rotate(${rand(-18, 18).toFixed(1)}deg)`;
            decoration.style.opacity = rand(0.55, 0.85).toFixed(2);

            section.appendChild(decoration);
        }
    });
}

// Function to navigate to sections
function showSection(sectionId) {
    const section = document.getElementById(sectionId);
    if (section) {
        section.scrollIntoView({ behavior: 'smooth' });
    }
}

// Setup navigation functionality
function setupNavigation() {
    // Mobile navigation toggle
    if (navToggle && navMenu) {
        navToggle.addEventListener('click', () => {
            const isExpanded = navToggle.getAttribute('aria-expanded') === 'true';
            navToggle.setAttribute('aria-expanded', !isExpanded);
            navMenu.classList.toggle('active');
            playSound('click-sound');
        });
    }

    // Navigation link clicks
    navLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            const href = link.getAttribute('href') || '';
            const isHashLink = href.startsWith('#');

            playSound('click-sound');

            // Close mobile menu if open
            if (navMenu && navMenu.classList.contains('active')) {
                navMenu.classList.remove('active');
                navToggle.setAttribute('aria-expanded', 'false');
            }

            if (isHashLink) {
                e.preventDefault();
                const targetId = href.substring(1);
                const targetSection = document.getElementById(targetId);
                if (targetSection) {
                    targetSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
            } else {
                // let browser navigate for non-hash links (e.g., projects.html)
            }
        });
    });

    // Close mobile menu when clicking outside
    document.addEventListener('click', (e) => {
        if (navMenu && navMenu.classList.contains('active') && 
            !navMenu.contains(e.target) && 
            !navToggle.contains(e.target)) {
            navMenu.classList.remove('active');
            navToggle.setAttribute('aria-expanded', 'false');
        }
    });

    // Handle escape key for mobile menu
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && navMenu && navMenu.classList.contains('active')) {
            navMenu.classList.remove('active');
            navToggle.setAttribute('aria-expanded', 'false');
        }
    });
}

// Setup navigation scroll effects
function setupNavigationScrollEffect() {
    let lastScrollY = window.scrollY;
    
    window.addEventListener('scroll', () => {
        const currentScrollY = window.scrollY;
        
        // Add shadow when scrolled
        if (currentScrollY > 50) {
            mainNavigation.classList.add('scrolled');
        } else {
            mainNavigation.classList.remove('scrolled');
        }
        
        // Update active navigation link based on scroll position
        updateActiveNavLink();
        
        lastScrollY = currentScrollY;
    });
}

// Update active navigation link based on current section
function updateActiveNavLink() {
    const scrollPosition = window.scrollY + 100; // Offset for fixed nav
    
    sections.forEach(section => {
        const sectionTop = section.offsetTop;
        const sectionHeight = section.offsetHeight;
        const sectionId = section.getAttribute('id');
        
        if (scrollPosition >= sectionTop && scrollPosition < sectionTop + sectionHeight) {
            // Remove active class from all nav links
            navLinks.forEach(link => link.classList.remove('active'));
            
            // Add active class to current section's nav link
            const activeLink = document.querySelector(`.nav-link[href="#${sectionId}"]`);
            if (activeLink) {
                activeLink.classList.add('active');
            }
        }
    });
}

// Export functions for other scripts
window.GameUI = {
    playSound,
    showSection,
    toggleTheme,
    toggleSound
};

/* ==========================
   Radial Avatar Audio Visualizer
   ========================== */
function initAvatarVisualizer() {
    const canvas = document.getElementById('avatar-visualizer');
    if (!canvas) return; // not on this page
    const audioEl = backgroundMusic; // existing reference
    if (!audioEl) return;

    const ctx = canvas.getContext('2d');
    let width, height, centerX, centerY, baseRadius;

    function resize() {
        const dpr = window.devicePixelRatio || 1;
        // Keep intrinsic canvas size in sync for crisp lines
        width = canvas.clientWidth * dpr;
        height = canvas.clientHeight * dpr;
        canvas.width = width;
        canvas.height = height;
        centerX = width / 2;
        centerY = height / 2;
        baseRadius = Math.min(width, height) * 0.32; // tighter to avatar edge
    }
    resize();
    window.addEventListener('resize', resize);

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    let audioCtx = null;
    let analyser = null;
    let sourceNode = null;
    let freqData = null;
    let started = false;

    function buildAudioGraph() {
        if (started || !AudioCtx) return;
        try {
            audioCtx = new AudioCtx();
            analyser = audioCtx.createAnalyser();
            analyser.fftSize = 256; // 128 usable bins
            sourceNode = audioCtx.createMediaElementSource(audioEl);
            sourceNode.connect(analyser);
            // Connect to destination so music still plays
            analyser.connect(audioCtx.destination);
            freqData = new Uint8Array(analyser.frequencyBinCount);
            started = true;
        } catch (e) {
            console.warn('Visualizer audio graph failed:', e);
        }
    }

    // Attempt to build when music plays (handles autoplay restrictions)
    audioEl.addEventListener('play', () => {
        if (!started) {
            buildAudioGraph();
        }
        if (audioCtx && audioCtx.state === 'suspended') {
            audioCtx.resume().catch(()=>{});
        }
    });

    // If already playing when we load
    if (!audioEl.paused) {
        buildAudioGraph();
    }

    // Precompute gradient cache per size
    let gradientCacheKey = null;
    let gradient = null;
    function getGradient() {
        const key = width + 'x' + height + '_' + document.body.getAttribute('data-theme');
        if (gradient && key === gradientCacheKey) return gradient;
        gradientCacheKey = key;
        gradient = ctx.createLinearGradient(0, 0, width, height);
        
        // Theme-aware colors
        const isDark = document.body.getAttribute('data-theme') === 'dark';
        if (isDark) {
            // Dark theme: bright colors
            gradient.addColorStop(0, '#bb86fc');
            gradient.addColorStop(1, '#03dac6');
        } else {
            // Light theme: darker, more visible colors
            gradient.addColorStop(0, '#5d34af'); // Primary color
            gradient.addColorStop(1, '#3e8948'); // Secondary color
        }
        return gradient;
    }

    // Simple smoothing buffer
    const smooth = []; // store previous values
    function smoothedVal(i, v) {
        const alpha = 0.6; // higher -> smoother
        smooth[i] = smooth[i] == null ? v : smooth[i] * alpha + v * (1 - alpha);
        return smooth[i];
    }

    function render() {
        requestAnimationFrame(render);
        if (!started) return; // nothing yet
        analyser.getByteFrequencyData(freqData);
        ctx.clearRect(0, 0, width, height);
        ctx.save();
        ctx.translate(centerX, centerY);

        const barsPerSide = 20;
        const bars = barsPerSide * 4; // 80 pixel bars around the square perimeter
        const step = Math.floor(freqData.length / bars);
        const half = Math.min(width, height) * 0.41; // hugs the square avatar border
        const maxBar = Math.min(width, height) * 0.08;
        const g = getGradient();
        const isDark = document.body.getAttribute('data-theme') === 'dark';
        const baseOpacity = isDark ? 0.45 : 0.6;
        const maxOpacity = isDark ? 0.55 : 0.4;
        const barThick = Math.max(3, Math.floor((half * 2) / barsPerSide) - 2);

        ctx.fillStyle = g;

        for (let i = 0; i < bars; i++) {
            const raw = freqData[i * step] / 255; // 0..1
            const eased = raw * raw;
            const val = smoothedVal(i, eased);
            const barLen = Math.max(4, Math.round(4 + val * maxBar));
            const side = Math.floor(i / barsPerSide);
            const idx = i % barsPerSide;
            const t = -half + ((idx + 0.5) / barsPerSide) * (half * 2);

            ctx.globalAlpha = baseOpacity + val * maxOpacity;

            if (side === 0) {
                // Top edge (bars grow upward)
                ctx.fillRect(Math.round(t - barThick / 2), Math.round(-half - barLen), barThick, barLen);
            } else if (side === 1) {
                // Right edge (bars grow right)
                ctx.fillRect(Math.round(half), Math.round(t - barThick / 2), barLen, barThick);
            } else if (side === 2) {
                // Bottom edge (bars grow downward)
                ctx.fillRect(Math.round(half - ((idx + 0.5) / barsPerSide) * (half * 2) - barThick / 2), Math.round(half), barThick, barLen);
            } else {
                // Left edge (bars grow left)
                ctx.fillRect(Math.round(-half - barLen), Math.round(half - ((idx + 0.5) / barsPerSide) * (half * 2) - barThick / 2), barLen, barThick);
            }
        }
        ctx.restore();
    }
    render();
}

// Projects Showcase: Featured Quests, HUD Filtering, Index View & Specs Modal
function initProjectsShowcase() {
    const grid = document.getElementById('projects-grid');
    if (!grid) return;

    const cards = Array.from(grid.querySelectorAll('.project-card'));
    const featuredGrid = document.getElementById('featured-projects-grid');
    const featuredWrap = document.getElementById('featured-projects-wrap');
    const indexView = document.getElementById('projects-index-view');
    const countReadout = document.getElementById('projects-count-readout');
    const filterButtons = Array.from(document.querySelectorAll('.hud-filter-btn'));
    const viewButtons = Array.from(document.querySelectorAll('.hud-view-btn'));
    const modal = document.getElementById('project-specs-modal');

    const MAX_VISIBLE_BADGES = 3;
    let activeFilter = 'all';
    let activeView = 'grid';

    // Extract full card metadata before trimming card badges, and add Specs button
    const projectRecords = cards.map((card, idx) => {
        const categories = (card.getAttribute('data-category') || '').split(/\s+/).filter(Boolean);
        const typeEl = card.querySelector('.project-type');
        const titleEl = card.querySelector('h3');
        const descEl = card.querySelector('.project-description');
        const techContainer = card.querySelector('.project-tech');
        const linksContainer = card.querySelector('.project-links');
        const mediaEl = card.querySelector('.project-image');

        const techs = techContainer
            ? Array.from(techContainer.querySelectorAll('.tech-badge')).map(b => b.textContent.trim())
            : [];

        const record = {
            index: idx,
            card,
            categories,
            featured: card.getAttribute('data-featured') === 'true',
            type: typeEl ? typeEl.textContent.trim() : '',
            title: titleEl ? titleEl.textContent.trim() : '',
            description: descEl ? descEl.textContent.trim() : '',
            techs,
            linksHTML: linksContainer ? linksContainer.innerHTML : '',
            mediaHTML: mediaEl ? mediaEl.innerHTML : ''
        };

        // Trim card badges to MAX_VISIBLE_BADGES + overflow pill for uniform height
        if (techContainer && techs.length > MAX_VISIBLE_BADGES) {
            const badges = Array.from(techContainer.querySelectorAll('.tech-badge'));
            badges.slice(MAX_VISIBLE_BADGES).forEach(b => b.remove());
            const overflow = document.createElement('span');
            overflow.className = 'tech-badge tech-badge-overflow';
            overflow.textContent = `+${techs.length - MAX_VISIBLE_BADGES}`;
            techContainer.appendChild(overflow);
        }

        // Add Specs button to card links
        if (linksContainer) {
            const specsBtn = document.createElement('button');
            specsBtn.type = 'button';
            specsBtn.className = 'project-specs-btn cursor-target';
            specsBtn.dataset.projectIndex = String(idx);
            specsBtn.textContent = 'Specs';
            linksContainer.appendChild(specsBtn);
        }

        return record;
    });

    // Populate Tier 1: Featured Quests
    if (featuredGrid) {
        const featuredRecords = projectRecords.filter(r => r.featured);
        if (featuredRecords.length === 0 && featuredWrap) {
            featuredWrap.hidden = true;
        } else {
            featuredRecords.forEach(r => {
                const clone = r.card.cloneNode(true);
                clone.removeAttribute('data-aos');
                clone.removeAttribute('data-aos-duration');
                clone.removeAttribute('data-animation');
                clone.classList.add('aos-animate');
                const imgBox = clone.querySelector('.project-image');
                if (imgBox) {
                    const badge = document.createElement('span');
                    badge.className = 'featured-badge';
                    badge.textContent = 'FEATURED';
                    imgBox.appendChild(badge);
                }
                featuredGrid.appendChild(clone);
            });
        }
    }

    // Update category filter counts dynamically
    filterButtons.forEach(btn => {
        const filter = btn.getAttribute('data-filter');
        const countEl = btn.querySelector('.filter-count');
        if (!countEl) return;
        const count = filter === 'all'
            ? projectRecords.length
            : projectRecords.filter(r => r.categories.includes(filter)).length;
        countEl.textContent = String(count);
    });

    function getMatchingRecords() {
        return activeFilter === 'all'
            ? projectRecords
            : projectRecords.filter(r => r.categories.includes(activeFilter));
    }

    function renderIndexView(records) {
        if (!indexView) return;
        indexView.innerHTML = '';
        records.forEach((r, i) => {
            const row = document.createElement('div');
            row.className = 'project-index-row';

            const num = document.createElement('span');
            num.className = 'project-index-num';
            num.textContent = `#${String(i + 1).padStart(2, '0')}`;

            const titleWrap = document.createElement('div');
            const title = document.createElement('div');
            title.className = 'project-index-title';
            title.textContent = r.title;
            const type = document.createElement('span');
            type.className = 'project-index-type';
            type.textContent = r.type;
            titleWrap.append(title, type);

            const techWrap = document.createElement('div');
            techWrap.className = 'project-index-tech';
            r.techs.slice(0, 3).forEach(t => {
                const pill = document.createElement('span');
                pill.className = 'tech-badge';
                pill.textContent = t;
                techWrap.appendChild(pill);
            });

            const actions = document.createElement('div');
            actions.className = 'project-index-actions';
            actions.innerHTML = r.linksHTML;
            const specsBtn = document.createElement('button');
            specsBtn.type = 'button';
            specsBtn.className = 'project-specs-btn cursor-target';
            specsBtn.dataset.projectIndex = String(r.index);
            specsBtn.textContent = 'Specs';
            actions.appendChild(specsBtn);

            row.append(num, titleWrap, techWrap, actions);
            indexView.appendChild(row);
        });
    }

    function applyFilterAndView() {
        const matches = getMatchingRecords();
        const matchSet = new Set(matches.map(r => r.index));

        projectRecords.forEach(r => {
            const visible = matchSet.has(r.index);
            r.card.classList.toggle('is-filtered-out', !visible);
            if (visible) {
                r.card.classList.add('aos-animate');
            }
        });

        if (countReadout) {
            countReadout.textContent = `SHOWING ${matches.length} / ${projectRecords.length}`;
        }

        if (activeView === 'index') {
            grid.hidden = true;
            if (indexView) {
                renderIndexView(matches);
                indexView.hidden = false;
            }
        } else {
            grid.hidden = false;
            if (indexView) {
                indexView.hidden = true;
            }
        }

        if (window.AOS && typeof window.AOS.refresh === 'function') {
            window.AOS.refresh();
        }
    }

    filterButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            activeFilter = btn.getAttribute('data-filter') || 'all';
            filterButtons.forEach(b => {
                const isCurrent = b === btn;
                b.classList.toggle('is-active', isCurrent);
                b.setAttribute('aria-selected', String(isCurrent));
            });
            applyFilterAndView();
        });
    });

    viewButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            activeView = btn.getAttribute('data-view') || 'grid';
            viewButtons.forEach(b => {
                const isCurrent = b === btn;
                b.classList.toggle('is-active', isCurrent);
                b.setAttribute('aria-pressed', String(isCurrent));
            });
            applyFilterAndView();
        });
    });

    // Specs Modal handling
    function openSpecsModal(index) {
        if (!modal) return;
        const record = projectRecords[index];
        if (!record) return;

        const mediaBox = document.getElementById('specs-modal-media');
        const typeBox = document.getElementById('specs-modal-type');
        const titleBox = document.getElementById('specs-modal-title');
        const descBox = document.getElementById('specs-modal-desc');
        const techBox = document.getElementById('specs-modal-tech');
        const linksBox = document.getElementById('specs-modal-links');

        if (mediaBox) mediaBox.innerHTML = record.mediaHTML;
        if (typeBox) typeBox.textContent = record.type || 'PROJECT SPECS';
        if (titleBox) titleBox.textContent = record.title;
        if (descBox) descBox.textContent = record.description;
        if (techBox) {
            techBox.innerHTML = '';
            record.techs.forEach(t => {
                const span = document.createElement('span');
                span.className = 'tech-badge';
                span.textContent = t;
                techBox.appendChild(span);
            });
        }
        if (linksBox) linksBox.innerHTML = record.linksHTML;

        modal.hidden = false;
        document.body.style.overflow = 'hidden';
    }

    function closeSpecsModal() {
        if (!modal || modal.hidden) return;
        modal.hidden = true;
        document.body.style.overflow = '';
    }

    document.addEventListener('click', (e) => {
        const specsTrigger = e.target.closest('.project-specs-btn');
        if (specsTrigger && specsTrigger.dataset.projectIndex !== undefined) {
            openSpecsModal(Number(specsTrigger.dataset.projectIndex));
            return;
        }
        if (e.target.closest('[data-close-specs]')) {
            closeSpecsModal();
        }
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeSpecsModal();
        }
    });

    applyFilterAndView();
}
