// Global State
let releaseNotes = [];
let selectedNote = null;

// DOM Elements
const refreshBtn = document.getElementById('refresh-btn');
const spinnerIcon = document.getElementById('spinner-icon');
const notesList = document.getElementById('notes-list');
const notesCount = document.getElementById('notes-count');
const appTitle = document.getElementById('app-title');

const selectedPreview = document.getElementById('selected-preview');
const previewTitle = document.getElementById('preview-title');
const previewDate = document.getElementById('preview-date');
const tweetText = document.getElementById('tweet-text');
const charCount = document.getElementById('char-count');
const tweetBtn = document.getElementById('tweet-btn');

const toast = document.getElementById('toast');
const toastMessage = document.getElementById('toast-message');

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    fetchReleaseNotes();
    
    // Event Listeners
    refreshBtn.addEventListener('click', fetchReleaseNotes);
    tweetText.addEventListener('input', updateCharCount);
    tweetBtn.addEventListener('click', shareOnTwitter);
});

// Helper to strip HTML tags for plain text usage (like Tweets)
function stripHtml(html) {
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = html;
    
    // Replace list items and block elements with spacing for clean formatting
    const lis = tempDiv.getElementsByTagName('li');
    for (let li of lis) {
        li.prepend('• ');
        li.append('\n');
    }
    const blocks = tempDiv.querySelectorAll('p, div, h1, h2, h3, h4, br');
    for (let block of blocks) {
        block.append('\n');
    }
    
    let text = tempDiv.textContent || tempDiv.innerText || '';
    
    // Normalize white spaces and clean extra lines
    return text.replace(/\n\s*\n/g, '\n').trim();
}

// Fetch Release Notes from Flask API
async function fetchReleaseNotes() {
    // Start Spinner and loading states
    spinnerIcon.classList.add('spinning');
    refreshBtn.disabled = true;
    
    // Show skeleton loaders
    notesList.innerHTML = `
        <div class="skeleton-card"></div>
        <div class="skeleton-card"></div>
        <div class="skeleton-card"></div>
    `;
    
    try {
        const response = await fetch('/api/release-notes');
        const data = await response.json();
        
        if (data.success) {
            releaseNotes = data.notes;
            notesCount.textContent = `${releaseNotes.length} updates`;
            if (data.title) {
                appTitle.textContent = data.title;
            }
            renderReleaseNotes();
            showToast('Release notes fetched successfully!', 'success');
        } else {
            throw new Error(data.error || 'Failed to fetch release notes');
        }
    } catch (error) {
        console.error('Error fetching release notes:', error);
        notesList.innerHTML = `
            <div class="composer-info" style="grid-column: 1/-1; padding: 40px 20px;">
                <svg style="width: 48px; height: 48px; color: #ef4444; margin-bottom: 16px;" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M12 2C6.48 2 2 6.48 2 12C2 17.52 6.48 22 12 22C17.52 22 22 17.52 22 12C22 6.48 17.52 2 12 2ZM13 17H11V15H13V17ZM13 13H11V7H13V13Z" fill="currentColor"/>
                </svg>
                <p class="info-text" style="font-weight: 600; color: #ef4444;">Error Loading Updates</p>
                <p class="info-text">${error.message}</p>
            </div>
        `;
        showToast(`Error: ${error.message}`, 'error');
    } finally {
        // Stop spinner and enable refresh button
        spinnerIcon.classList.remove('spinning');
        refreshBtn.disabled = false;
    }
}

// Render Release Notes as Cards
function renderReleaseNotes() {
    if (releaseNotes.length === 0) {
        notesList.innerHTML = `
            <div class="composer-info" style="padding: 40px 20px;">
                <p class="info-text">No release notes found.</p>
            </div>
        `;
        return;
    }
    
    notesList.innerHTML = '';
    
    releaseNotes.forEach((note, index) => {
        const card = document.createElement('div');
        card.className = 'note-card';
        if (selectedNote && selectedNote.id === note.id) {
            card.classList.add('selected');
        }
        
        card.innerHTML = `
            <div class="note-header">
                <h3 class="note-title">${note.title}</h3>
                <span class="note-date">${note.formatted_date || note.updated}</span>
            </div>
            <div class="note-content">${note.content}</div>
            <div class="select-indicator">
                <span>${selectedNote && selectedNote.id === note.id ? 'Selected for Tweet' : 'Select to Tweet'}</span>
                <div class="indicator-dot"></div>
            </div>
        `;
        
        card.addEventListener('click', () => selectNote(note, card));
        notesList.appendChild(card);
    });
}

// Select a specific release note
function selectNote(note, cardElement) {
    // Remove selected state from all cards
    document.querySelectorAll('.note-card').forEach(c => c.classList.remove('selected'));
    
    // If clicking already selected card, keep or toggle
    selectedNote = note;
    cardElement.classList.add('selected');
    
    // Update indicator labels
    document.querySelectorAll('.note-card').forEach(c => {
        const label = c.querySelector('.select-indicator span');
        if (c.classList.contains('selected')) {
            label.textContent = 'Selected for Tweet';
        } else {
            label.textContent = 'Select to Tweet';
        }
    });

    // Show selected preview
    selectedPreview.style.display = 'flex';
    previewTitle.textContent = note.title;
    previewDate.textContent = note.formatted_date || note.updated;
    
    // Generate Tweet content
    generateTweetContent(note);
}

// Generate pre-populated tweet content within the 280-char limit
function generateTweetContent(note) {
    const hashtags = ' #BigQuery #GoogleCloud';
    const link = `\n\nRead more: ${note.link}`;
    
    // Twitter counts links as 23 characters regardless of actual length
    const twitterLinkLength = 23 + 12; // 23 for link, 12 for "\n\nRead more: "
    const suffix = hashtags + link;
    const suffixLength = hashtags.length + twitterLinkLength;
    
    const maxTitleAndTextLength = 280 - suffixLength - 5; // offset for ellipses and newlines
    
    let plainContent = stripHtml(note.content);
    let titleText = `🚀 BigQuery Update: ${note.title}\n\n`;
    
    let availableLength = maxTitleAndTextLength - titleText.length;
    
    if (availableLength < 0) {
        // If title itself is too long
        titleText = `🚀 BigQuery: ${note.title.substring(0, maxTitleAndTextLength - 20)}...\n\n`;
        availableLength = maxTitleAndTextLength - titleText.length;
    }
    
    let tweetBody = '';
    if (plainContent.length > availableLength) {
        tweetBody = plainContent.substring(0, availableLength - 3) + '...';
    } else {
        tweetBody = plainContent;
    }
    
    const fullTweet = `${titleText}${tweetBody}${suffix}`;
    tweetText.value = fullTweet;
    
    updateCharCount();
}

// Update Character Counter and validate
function updateCharCount() {
    const text = tweetText.value;
    
    // Account for Twitter link length parsing
    // Find all HTTP/HTTPS links
    const urlRegex = /https?:\/\/[^\s]+/g;
    const urls = text.match(urlRegex) || [];
    
    let plainTextLength = text.replace(urlRegex, '').length;
    let linkCount = urls.length * 23; // Twitter counts any link as 23 characters
    
    const totalLength = plainTextLength + linkCount;
    
    charCount.textContent = totalLength;
    
    // Style counter based on limit
    if (totalLength > 280) {
        charCount.parentElement.className = 'char-counter limit';
        tweetBtn.disabled = true;
    } else if (totalLength > 250) {
        charCount.parentElement.className = 'char-counter warning';
        tweetBtn.disabled = false;
    } else {
        charCount.parentElement.className = 'char-counter';
        tweetBtn.disabled = text.trim().length === 0;
    }
}

// Share Tweet on Twitter/X (Opens window)
function shareOnTwitter() {
    const text = tweetText.value;
    if (text.trim().length === 0) return;
    
    const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(twitterUrl, '_blank', 'noopener,noreferrer,width=550,height=420');
    showToast('Redirected to Twitter/X compose window!', 'success');
}

// Toast notification helper
function showToast(message, type = 'success') {
    toastMessage.textContent = message;
    toast.className = `toast ${type} show`;
    
    // Auto hide after 4 seconds
    setTimeout(() => {
        toast.classList.remove('show');
    }, 4000);
}
