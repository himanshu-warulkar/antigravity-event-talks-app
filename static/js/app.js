// App State
let state = {
    releases: [],
    selectedId: null,
    currentFilter: 'all',
    searchQuery: ''
};

// DOM Elements
const refreshBtn = document.getElementById('refresh-btn');
const refreshIcon = refreshBtn.querySelector('.refresh-icon');
const totalCountEl = document.getElementById('total-count');
const lastCheckedEl = document.getElementById('last-checked');
const searchInput = document.getElementById('search-input');
const clearSearchBtn = document.getElementById('clear-search');
const filterChips = document.querySelectorAll('.chip');
const loadingState = document.getElementById('loading-state');
const errorState = document.getElementById('error-state');
const errorMessage = document.getElementById('error-message');
const emptyState = document.getElementById('empty-state');
const retryBtn = document.getElementById('retry-btn');
const releasesFeed = document.getElementById('releases-feed');

// Tweet Drawer Elements
const tweetDrawer = document.getElementById('tweet-drawer');
const drawerOverlay = tweetDrawer.querySelector('.drawer-overlay');
const closeDrawerBtn = document.getElementById('close-drawer');
const tweetDateEl = document.getElementById('tweet-date');
const tweetTypeEl = document.getElementById('tweet-type');
const tweetContentPreview = document.getElementById('tweet-content-preview');
const tweetTextarea = document.getElementById('tweet-textarea');
const charCountEl = document.getElementById('char-count');
const btnCancelTweet = document.getElementById('btn-cancel-tweet');
const btnShareTweet = document.getElementById('btn-share-tweet');

// Initialize the Application
document.addEventListener('DOMContentLoaded', () => {
    fetchReleases();
    setupEventListeners();
});

// Setup Event Listeners
function setupEventListeners() {
    // Refresh & Retry
    refreshBtn.addEventListener('click', fetchReleases);
    retryBtn.addEventListener('click', fetchReleases);
    
    // Search
    searchInput.addEventListener('input', (e) => {
        state.searchQuery = e.target.value;
        if (state.searchQuery.length > 0) {
            clearSearchBtn.style.display = 'block';
        } else {
            clearSearchBtn.style.display = 'none';
        }
        renderReleases();
    });
    
    clearSearchBtn.addEventListener('click', () => {
        searchInput.value = '';
        state.searchQuery = '';
        clearSearchBtn.style.display = 'none';
        searchInput.focus();
        renderReleases();
    });
    
    // Filter Chips
    filterChips.forEach(chip => {
        chip.addEventListener('click', () => {
            filterChips.forEach(c => c.classList.remove('active'));
            chip.classList.add('active');
            state.currentFilter = chip.getAttribute('data-type');
            renderReleases();
        });
    });
    
    // Tweet Drawer actions
    closeDrawerBtn.addEventListener('click', closeTweetDrawer);
    drawerOverlay.addEventListener('click', closeTweetDrawer);
    btnCancelTweet.addEventListener('click', closeTweetDrawer);
    
    tweetTextarea.addEventListener('input', updateCharCount);
    
    btnShareTweet.addEventListener('click', () => {
        const text = tweetTextarea.value.trim();
        if (text.length === 0) return;
        if (text.length > 280) {
            alert("Your tweet exceeds the 280-character limit.");
            return;
        }
        
        const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
        window.open(twitterUrl, '_blank', 'noopener,noreferrer');
        closeTweetDrawer();
    });
}

// Fetch Release Notes from Backend API
async function fetchReleases() {
    // Toggle state to loading
    showSection('loading');
    refreshBtn.disabled = true;
    refreshIcon.classList.add('spinning');
    
    try {
        const response = await fetch('/api/releases');
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        const data = await response.json();
        
        if (data.success) {
            state.releases = data.releases;
            
            // Update Stats Bar
            totalCountEl.textContent = state.releases.length;
            const now = new Date();
            lastCheckedEl.textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            
            showSection('feed');
            renderReleases();
        } else {
            throw new Error(data.error || 'Unknown error occurred while parsing the feed.');
        }
    } catch (error) {
        console.error('Error fetching release notes:', error);
        errorMessage.textContent = error.message || 'Could not fetch data from the server.';
        showSection('error');
    } finally {
        refreshBtn.disabled = false;
        refreshIcon.classList.remove('spinning');
    }
}

// Helper to toggle visibility of loading, error, and feed sections
function showSection(section) {
    loadingState.style.display = 'none';
    errorState.style.display = 'none';
    emptyState.style.display = 'none';
    releasesFeed.style.display = 'none';
    
    if (section === 'loading') {
        loadingState.style.display = 'block';
    } else if (section === 'error') {
        errorState.style.display = 'flex';
    } else if (section === 'feed') {
        releasesFeed.style.display = 'grid';
    } else if (section === 'empty') {
        emptyState.style.display = 'flex';
    }
}

// Filter and Render Release Notes
function renderReleases() {
    releasesFeed.innerHTML = '';
    
    // Filter logic
    let filtered = state.releases;
    
    // 1. Tag filter
    if (state.currentFilter !== 'all') {
        filtered = filtered.filter(item => item.type.toLowerCase() === state.currentFilter.toLowerCase());
    }
    
    // 2. Search filter
    if (state.searchQuery.trim().length > 0) {
        const query = state.searchQuery.toLowerCase().trim();
        filtered = filtered.filter(item => {
            return item.content_text.toLowerCase().includes(query) || 
                   item.type.toLowerCase().includes(query) || 
                   item.date.toLowerCase().includes(query);
        });
    }
    
    if (filtered.length === 0) {
        showSection('empty');
        return;
    }
    
    showSection('feed');
    
    filtered.forEach(item => {
        const card = document.createElement('div');
        const isSelected = item.id === state.selectedId;
        
        card.className = `release-card card ${isSelected ? 'selected' : ''}`;
        card.dataset.id = item.id;
        
        // Define badge style class
        const badgeClass = getBadgeClass(item.type);
        
        card.innerHTML = `
            <div class="card-header">
                <span class="date-text">
                    <i class="fa-regular fa-calendar"></i> ${item.date}
                </span>
                <span class="badge ${badgeClass}">${item.type}</span>
            </div>
            <div class="card-content">
                ${item.content_html}
            </div>
            <div class="card-footer">
                <a href="${item.link}" target="_blank" class="external-link" onclick="event.stopPropagation();">
                    <span>Google Release Page</span>
                    <i class="fa-solid fa-arrow-up-right-from-square"></i>
                </a>
                <div class="selection-indicator">
                    <i class="${isSelected ? 'fa-solid fa-circle-check' : 'fa-regular fa-circle'}"></i>
                    <span>${isSelected ? 'Selected' : 'Select to Tweet'}</span>
                </div>
            </div>
        `;
        
        // Card click handler for selecting to tweet
        card.addEventListener('click', () => handleCardSelection(item));
        
        releasesFeed.appendChild(card);
    });
}

// Map tag names to CSS classes
function getBadgeClass(type) {
    const t = type.toLowerCase();
    if (t.includes('feature')) return 'feature';
    if (t.includes('issue') || t.includes('bug') || t.includes('fix')) return 'issue';
    if (t.includes('announcement')) return 'announcement';
    if (t.includes('deprecation')) return 'deprecation';
    return 'general';
}

// Handle Select Card to Tweet
function handleCardSelection(item) {
    if (state.selectedId === item.id) {
        // Deselect if already selected
        closeTweetDrawer();
    } else {
        state.selectedId = item.id;
        renderReleases();
        openTweetDrawer(item);
    }
}

// Open Floating Tweet Drawer
function openTweetDrawer(item) {
    tweetDateEl.textContent = item.date;
    tweetTypeEl.textContent = item.type;
    tweetTypeEl.className = `badge ${getBadgeClass(item.type)}`;
    
    // Preview content (shortened plain text)
    const previewText = item.content_text.length > 180 
        ? item.content_text.substring(0, 180).trim() + '...' 
        : item.content_text;
    tweetContentPreview.textContent = previewText;
    
    // Preconstruct tweet content
    const tweetText = constructTweetText(item);
    tweetTextarea.value = tweetText;
    updateCharCount();
    
    tweetDrawer.classList.add('open');
}

// Close Tweet Drawer
function closeTweetDrawer() {
    state.selectedId = null;
    tweetDrawer.classList.remove('open');
    renderReleases();
}

// Construct Tweet Text within character limits (X is 280 chars)
function constructTweetText(item) {
    const prefix = `📢 BigQuery ${item.type} Update (${item.date}): `;
    const hashtags = `\n#GoogleCloud #BigQuery`;
    const readMore = item.link ? `\nRead more: ${item.link}` : '';
    
    // Calculate space for description
    const totalFixedLength = prefix.length + hashtags.length + readMore.length;
    const maxDescLength = 280 - totalFixedLength - 4; // -4 for '...'
    
    let description = item.content_text;
    if (description.length > maxDescLength) {
        description = description.substring(0, maxDescLength).trim() + '...';
    }
    
    return `${prefix}${description}${readMore}${hashtags}`;
}

// Update character counter in the text area
function updateCharCount() {
    const len = tweetTextarea.value.length;
    charCountEl.textContent = `${len} / 280`;
    
    charCountEl.className = '';
    if (len > 280) {
        charCountEl.classList.add('error');
        btnShareTweet.disabled = true;
    } else if (len > 250) {
        charCountEl.classList.add('warning');
        btnShareTweet.disabled = false;
    } else {
        btnShareTweet.disabled = false;
    }
}
