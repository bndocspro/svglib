/**
 * SVG Gallery Application
 * A modern image gallery with category browsing, search, and download functionality
 * Light Theme Edition
 */

// ============================================
// Application State
// ============================================
const state = {
    images: [],
    categories: {},
    filteredImages: [],
    currentCategory: 'all',
    searchQuery: '',
    currentImageIndex: 0,
    isLightboxOpen: false,
    imagesPerPage: 48,
    currentPage: 1,
    isLoading: true,
    preloadedImages: new Set()
};

// Image base path
const IMG_BASE_PATH = './img/';

// ============================================
// DOM Elements
// ============================================
const elements = {
    // Header
    searchInput: document.getElementById('searchInput'),
    clearSearch: document.getElementById('clearSearch'),
    totalImages: document.getElementById('totalImages'),
    totalCategories: document.getElementById('totalCategories'),
    header: document.getElementById('header'),

    // Categories
    categoriesGrid: document.getElementById('categoriesGrid'),
    categoriesWrapper: document.getElementById('categoriesWrapper'),
    toggleCategories: document.getElementById('toggleCategories'),

    // Gallery
    galleryGrid: document.getElementById('galleryGrid'),
    galleryTitle: document.getElementById('galleryTitle'),
    galleryCount: document.getElementById('galleryCount'),
    emptyState: document.getElementById('emptyState'),
    loadingState: document.getElementById('loadingState'),

    // Lightbox
    lightbox: document.getElementById('lightbox'),
    lightboxImage: document.getElementById('lightboxImage'),
    lightboxTitle: document.getElementById('lightboxTitle'),
    lightboxCategory: document.getElementById('lightboxCategory'),
    lightboxKeywords: document.getElementById('lightboxKeywords'),
    lightboxDownload: document.getElementById('lightboxDownload'),
    lightboxClose: document.getElementById('lightboxClose'),
    lightboxPrev: document.getElementById('lightboxPrev'),
    lightboxNext: document.getElementById('lightboxNext'),

    // Utilities
    backToTop: document.getElementById('backToTop'),
    toast: document.getElementById('toast'),
    toastMessage: document.getElementById('toastMessage')
};

// ============================================
// Utility Functions
// ============================================
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

function throttle(func, limit) {
    let inThrottle;
    return function (...args) {
        if (!inThrottle) {
            func.apply(this, args);
            inThrottle = true;
            setTimeout(() => inThrottle = false, limit);
        }
    };
}

function formatImageName(path) {
    const filename = path.split('/').pop().replace('.svg', '');
    return filename
        .replace(/_/g, ' ')
        .replace(/-/g, ' ')
        .split(' ')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');
}

function formatCategoryName(category) {
    return category
        .replace(/_/g, ' ')
        .replace(/-/g, ' ')
        .split(' ')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');
}

function getCategoryFromPath(path) {
    return path.split('/')[0];
}

function showToast(message, duration = 3000) {
    elements.toastMessage.textContent = message;
    elements.toast.classList.add('visible');

    setTimeout(() => {
        elements.toast.classList.remove('visible');
    }, duration);
}

function animateValue(element, start, end, duration) {
    const range = end - start;
    const startTime = performance.now();

    function updateValue(currentTime) {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);

        // Ease out cubic
        const easeOut = 1 - Math.pow(1 - progress, 3);
        const current = Math.floor(start + range * easeOut);

        element.textContent = current.toLocaleString();

        if (progress < 1) {
            requestAnimationFrame(updateValue);
        }
    }

    requestAnimationFrame(updateValue);
}

// ============================================
// Data Loading
// ============================================
async function loadAssetIndex() {
    try {
        const response = await fetch(`${IMG_BASE_PATH}asset_index.json`);
        if (!response.ok) throw new Error('Failed to load asset index');

        const data = await response.json();
        processImageData(data);
    } catch (error) {
        console.error('Error loading asset index:', error);
        elements.loadingState.innerHTML = `
            <svg class="empty-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                <circle cx="12" cy="12" r="10"/>
                <line x1="12" y1="8" x2="12" y2="12"/>
                <circle cx="12" cy="16" r="0.5" fill="currentColor"/>
            </svg>
            <h3 class="empty-title">Unable to load gallery</h3>
            <p class="empty-text">Please make sure asset_index.json exists in the img folder</p>
        `;
    }
}

function processImageData(data) {
    // Process images and extract categories
    state.images = data.map((item, index) => ({
        id: index,
        path: item.path,
        fullPath: `${IMG_BASE_PATH}${item.path}`,
        name: formatImageName(item.path),
        category: getCategoryFromPath(item.path),
        keywords: item.keywords || []
    }));

    // Extract unique categories with counts
    state.images.forEach(image => {
        const cat = image.category;
        if (!state.categories[cat]) {
            state.categories[cat] = {
                name: cat,
                displayName: formatCategoryName(cat),
                count: 0
            };
        }
        state.categories[cat].count++;
    });

    // Sort categories by count (descending)
    const sortedCategories = Object.values(state.categories).sort((a, b) => b.count - a.count);
    state.categories = {};
    sortedCategories.forEach(cat => {
        state.categories[cat.name] = cat;
    });

    // Initialize filtered images
    state.filteredImages = [...state.images];
    state.isLoading = false;

    // Update UI with animations
    updateStats();
    renderCategories();
    renderGallery();

    // Hide loading state with fade
    elements.loadingState.style.opacity = '0';
    setTimeout(() => {
        elements.loadingState.style.display = 'none';
    }, 300);
}

// ============================================
// Rendering Functions
// ============================================
function updateStats() {
    // Animate the numbers
    animateValue(elements.totalImages, 0, state.images.length, 800);
    animateValue(elements.totalCategories, 0, Object.keys(state.categories).length, 600);
}

function renderCategories() {
    const categoriesHTML = Object.values(state.categories).map(cat => `
        <button class="category-chip ${state.currentCategory === cat.name ? 'active' : ''}" 
                data-category="${cat.name}"
                aria-label="Filter by ${cat.displayName}"
                title="${cat.count} images">
            <span>${cat.displayName}</span>
            <span class="count">${cat.count}</span>
        </button>
    `).join('');

    // Add "All" category at the beginning
    const allCount = state.images.length;
    const allChip = `
        <button class="category-chip ${state.currentCategory === 'all' ? 'active' : ''}" 
                data-category="all"
                aria-label="Show all images"
                title="${allCount} images">
            <span>All Images</span>
            <span class="count">${allCount}</span>
        </button>
    `;

    elements.categoriesGrid.innerHTML = allChip + categoriesHTML;

    // Set max-height for animation after a short delay
    requestAnimationFrame(() => {
        elements.categoriesWrapper.style.maxHeight = elements.categoriesGrid.scrollHeight + 'px';
    });
}

function renderGallery() {
    const imagesToRender = state.filteredImages.slice(0, state.imagesPerPage * state.currentPage);

    if (imagesToRender.length === 0) {
        elements.galleryGrid.innerHTML = '';
        elements.emptyState.style.display = 'flex';
        elements.galleryCount.textContent = '0 images';
        return;
    }

    elements.emptyState.style.display = 'none';

    const galleryHTML = imagesToRender.map((image, index) => `
        <article class="image-card" data-index="${index}" data-id="${image.id}" aria-label="${image.name}">
            <div class="image-card-inner">
                <img src="${image.fullPath}" alt="${image.name}" loading="lazy" decoding="async">
            </div>
            <div class="image-card-overlay">
                <h3 class="image-card-title">${image.name}</h3>
                <span class="image-card-category">${formatCategoryName(image.category)}</span>
            </div>
            <div class="image-card-actions">
                <button class="card-action-btn download-btn" data-path="${image.fullPath}" data-name="${image.name}" aria-label="Download ${image.name}" title="Download">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                        <polyline points="7 10 12 15 17 10"/>
                        <line x1="12" y1="15" x2="12" y2="3"/>
                    </svg>
                </button>
            </div>
        </article>
    `).join('');

    elements.galleryGrid.innerHTML = galleryHTML;
    elements.galleryCount.textContent = `${state.filteredImages.length.toLocaleString()} images`;

    // Update gallery title based on current filter
    if (state.searchQuery) {
        elements.galleryTitle.textContent = `Search Results`;
    } else if (state.currentCategory === 'all') {
        elements.galleryTitle.textContent = 'All Images';
    } else {
        const categoryData = state.categories[state.currentCategory];
        elements.galleryTitle.textContent = categoryData ? categoryData.displayName : formatCategoryName(state.currentCategory);
    }
}

// ============================================
// Filtering & Search
// ============================================
function filterImages() {
    let filtered = [...state.images];

    // Filter by category
    if (state.currentCategory !== 'all') {
        filtered = filtered.filter(img => img.category === state.currentCategory);
    }

    // Filter by search query
    if (state.searchQuery) {
        const query = state.searchQuery.toLowerCase();
        filtered = filtered.filter(img => {
            const nameMatch = img.name.toLowerCase().includes(query);
            const categoryMatch = img.category.toLowerCase().includes(query);
            const keywordsMatch = img.keywords.some(keyword =>
                keyword.toLowerCase().includes(query)
            );
            return nameMatch || categoryMatch || keywordsMatch;
        });
    }

    state.filteredImages = filtered;
    state.currentPage = 1;
    renderGallery();
}

function setCategory(category) {
    state.currentCategory = category;

    // Update active state in UI
    document.querySelectorAll('.category-chip').forEach(chip => {
        chip.classList.toggle('active', chip.dataset.category === category);
    });

    filterImages();

    // Smooth scroll to gallery section
    const gallerySection = document.querySelector('.gallery-section');
    const headerHeight = elements.header.offsetHeight;
    const targetPosition = gallerySection.offsetTop - headerHeight - 20;

    window.scrollTo({
        top: targetPosition,
        behavior: 'smooth'
    });
}

const handleSearch = debounce((query) => {
    state.searchQuery = query.trim();
    elements.clearSearch.classList.toggle('visible', query.length > 0);
    filterImages();
}, 250);

// ============================================
// Lightbox Functions
// ============================================
function openLightbox(imageIndex) {
    state.currentImageIndex = imageIndex;
    state.isLightboxOpen = true;
    updateLightboxContent();
    elements.lightbox.classList.add('active');
    document.body.style.overflow = 'hidden';

    // Preload adjacent images
    preloadAdjacentImages();

    // Focus management for accessibility
    elements.lightboxClose.focus();
}

function closeLightbox() {
    state.isLightboxOpen = false;
    elements.lightbox.classList.remove('active');
    document.body.style.overflow = '';

    // Return focus to the image card
    const card = elements.galleryGrid.querySelector(`[data-index="${state.currentImageIndex}"]`);
    if (card) card.focus();
}

function updateLightboxContent() {
    const image = state.filteredImages[state.currentImageIndex];
    if (!image) return;

    // Add loading state
    elements.lightboxImage.style.opacity = '0.5';

    elements.lightboxImage.onload = () => {
        elements.lightboxImage.style.opacity = '1';
    };

    elements.lightboxImage.src = image.fullPath;
    elements.lightboxImage.alt = image.name;
    elements.lightboxTitle.textContent = image.name;
    elements.lightboxCategory.textContent = formatCategoryName(image.category);

    // Render keywords (limit to 12)
    const keywordsHTML = image.keywords.slice(0, 12).map(keyword =>
        `<span class="keyword-tag">${keyword}</span>`
    ).join('');
    elements.lightboxKeywords.innerHTML = keywordsHTML;

    // Store download info
    elements.lightboxDownload.dataset.path = image.fullPath;
    elements.lightboxDownload.dataset.name = image.name;

    // Update navigation button states
    elements.lightboxPrev.style.opacity = state.currentImageIndex === 0 ? '0.3' : '1';
    elements.lightboxPrev.style.pointerEvents = state.currentImageIndex === 0 ? 'none' : 'auto';

    elements.lightboxNext.style.opacity = state.currentImageIndex === state.filteredImages.length - 1 ? '0.3' : '1';
    elements.lightboxNext.style.pointerEvents = state.currentImageIndex === state.filteredImages.length - 1 ? 'none' : 'auto';
}

function navigateLightbox(direction) {
    const newIndex = state.currentImageIndex + direction;
    if (newIndex >= 0 && newIndex < state.filteredImages.length) {
        state.currentImageIndex = newIndex;
        updateLightboxContent();
        preloadAdjacentImages();
    }
}

function preloadAdjacentImages() {
    const indices = [
        state.currentImageIndex - 1,
        state.currentImageIndex + 1,
        state.currentImageIndex + 2
    ];

    indices.forEach(index => {
        if (index >= 0 && index < state.filteredImages.length) {
            const image = state.filteredImages[index];
            if (!state.preloadedImages.has(image.fullPath)) {
                const img = new Image();
                img.src = image.fullPath;
                state.preloadedImages.add(image.fullPath);
            }
        }
    });
}

// ============================================
// Download Function
// ============================================
async function downloadImage(path, name) {
    try {
        const response = await fetch(path);
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);

        const link = document.createElement('a');
        link.href = url;
        link.download = `${name.replace(/\s+/g, '_').toLowerCase()}.svg`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);

        showToast(`✓ Downloaded: ${name}.svg`);
    } catch (error) {
        console.error('Download failed:', error);
        showToast('✗ Download failed. Please try again.');
    }
}

// ============================================
// Infinite Scroll / Load More
// ============================================
function setupInfiniteScroll() {
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting && !state.isLoading) {
                const totalPages = Math.ceil(state.filteredImages.length / state.imagesPerPage);
                if (state.currentPage < totalPages) {
                    state.currentPage++;
                    appendMoreImages();
                }
            }
        });
    }, {
        rootMargin: '300px',
        threshold: 0.1
    });

    // Create a sentinel element
    const sentinel = document.createElement('div');
    sentinel.id = 'scroll-sentinel';
    sentinel.style.height = '1px';
    sentinel.style.marginTop = '20px';
    elements.galleryGrid.parentElement.appendChild(sentinel);
    observer.observe(sentinel);
}

function appendMoreImages() {
    const startIndex = (state.currentPage - 1) * state.imagesPerPage;
    const endIndex = state.currentPage * state.imagesPerPage;
    const newImages = state.filteredImages.slice(startIndex, endIndex);

    const newHTML = newImages.map((image, idx) => `
        <article class="image-card" data-index="${startIndex + idx}" data-id="${image.id}" aria-label="${image.name}">
            <div class="image-card-inner">
                <img src="${image.fullPath}" alt="${image.name}" loading="lazy" decoding="async">
            </div>
            <div class="image-card-overlay">
                <h3 class="image-card-title">${image.name}</h3>
                <span class="image-card-category">${formatCategoryName(image.category)}</span>
            </div>
            <div class="image-card-actions">
                <button class="card-action-btn download-btn" data-path="${image.fullPath}" data-name="${image.name}" aria-label="Download ${image.name}" title="Download">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                        <polyline points="7 10 12 15 17 10"/>
                        <line x1="12" y1="15" x2="12" y2="3"/>
                    </svg>
                </button>
            </div>
        </article>
    `).join('');

    elements.galleryGrid.insertAdjacentHTML('beforeend', newHTML);
}

// ============================================
// Event Listeners
// ============================================
function setupEventListeners() {
    // Search
    elements.searchInput.addEventListener('input', (e) => {
        handleSearch(e.target.value);
    });

    elements.searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            elements.searchInput.blur();
            elements.searchInput.value = '';
            state.searchQuery = '';
            elements.clearSearch.classList.remove('visible');
            filterImages();
        }
    });

    elements.clearSearch.addEventListener('click', () => {
        elements.searchInput.value = '';
        state.searchQuery = '';
        elements.clearSearch.classList.remove('visible');
        filterImages();
        elements.searchInput.focus();
    });

    // Categories
    elements.categoriesGrid.addEventListener('click', (e) => {
        const chip = e.target.closest('.category-chip');
        if (chip) {
            setCategory(chip.dataset.category);
        }
    });

    // Toggle categories visibility
    elements.toggleCategories.addEventListener('click', () => {
        const isCollapsed = elements.toggleCategories.classList.toggle('collapsed');
        elements.categoriesWrapper.classList.toggle('collapsed');
        elements.toggleCategories.setAttribute('title', isCollapsed ? 'Expand categories' : 'Collapse categories');
    });

    // Gallery clicks (event delegation)
    elements.galleryGrid.addEventListener('click', (e) => {
        // Download button click
        const downloadBtn = e.target.closest('.download-btn');
        if (downloadBtn) {
            e.stopPropagation();
            downloadImage(downloadBtn.dataset.path, downloadBtn.dataset.name);
            return;
        }

        // Image card click - open lightbox
        const card = e.target.closest('.image-card');
        if (card) {
            const index = parseInt(card.dataset.index);
            openLightbox(index);
        }
    });

    // Lightbox controls
    elements.lightboxClose.addEventListener('click', closeLightbox);
    elements.lightboxPrev.addEventListener('click', () => navigateLightbox(-1));
    elements.lightboxNext.addEventListener('click', () => navigateLightbox(1));

    elements.lightboxDownload.addEventListener('click', () => {
        downloadImage(elements.lightboxDownload.dataset.path, elements.lightboxDownload.dataset.name);
    });

    // Close lightbox on overlay click
    elements.lightbox.querySelector('.lightbox-overlay').addEventListener('click', closeLightbox);

    // Keyboard navigation
    document.addEventListener('keydown', (e) => {
        if (state.isLightboxOpen) {
            switch (e.key) {
                case 'Escape':
                    closeLightbox();
                    break;
                case 'ArrowLeft':
                    navigateLightbox(-1);
                    break;
                case 'ArrowRight':
                    navigateLightbox(1);
                    break;
                case 'd':
                case 'D':
                    downloadImage(elements.lightboxDownload.dataset.path, elements.lightboxDownload.dataset.name);
                    break;
            }
            return;
        }

        // Focus search on '/' key
        if (e.key === '/' && document.activeElement !== elements.searchInput) {
            e.preventDefault();
            elements.searchInput.focus();
            elements.searchInput.select();
        }
    });

    // Header scroll effect with throttling
    const handleScroll = throttle(() => {
        elements.header.classList.toggle('scrolled', window.scrollY > 50);
        elements.backToTop.classList.toggle('visible', window.scrollY > 500);
    }, 100);

    window.addEventListener('scroll', handleScroll, { passive: true });

    // Back to top
    elements.backToTop.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    // Touch gestures for lightbox (swipe)
    let touchStartX = 0;
    let touchEndX = 0;

    elements.lightbox.addEventListener('touchstart', (e) => {
        touchStartX = e.changedTouches[0].screenX;
    }, { passive: true });

    elements.lightbox.addEventListener('touchend', (e) => {
        touchEndX = e.changedTouches[0].screenX;
        handleSwipe();
    }, { passive: true });

    function handleSwipe() {
        const swipeThreshold = 50;
        const diff = touchStartX - touchEndX;

        if (Math.abs(diff) > swipeThreshold) {
            if (diff > 0) {
                // Swipe left - next image
                navigateLightbox(1);
            } else {
                // Swipe right - previous image
                navigateLightbox(-1);
            }
        }
    }
}

// ============================================
// Initialize Application
// ============================================
async function init() {
    setupEventListeners();
    setupInfiniteScroll();
    await loadAssetIndex();

    // Log initialization complete
    console.log('🖼️ SVG Gallery initialized successfully!');
    console.log(`📚 Loaded ${state.images.length} images in ${Object.keys(state.categories).length} categories`);
}

// Start the application when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
