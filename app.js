document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const urlForm = document.getElementById('url-form');
    const urlInput = document.getElementById('url-input');
    const errorMsg = document.getElementById('error-msg');
    
    const resultCard = document.getElementById('result-card');
    const shortenedUrlText = document.getElementById('shortened-url-text');
    const btnCopy = document.getElementById('btn-copy');
    const btnQr = document.getElementById('btn-qr');
    const qrContainer = document.getElementById('qr-container');
    const qrImg = document.getElementById('qr-img');
    
    const historyList = document.getElementById('history-list');
    const btnClearAll = document.getElementById('btn-clear-all');
    
    const redirectOverlay = document.getElementById('redirect-overlay');
    const redirectStatus = document.getElementById('redirect-status');
    const redirectUrl = document.getElementById('redirect-url');
    const errorScreen = document.getElementById('error-screen');
    const btnGoHome = document.getElementById('btn-go-home');

    // Init App
    checkRedirect();
    renderHistory();

    // Event Listeners
    urlForm.addEventListener('submit', handleFormSubmit);
    btnCopy.addEventListener('click', () => copyToClipboard(shortenedUrlText.innerText, btnCopy));
    btnQr.addEventListener('click', toggleQrCode);
    btnClearAll.addEventListener('click', clearAllHistory);
    btnGoHome.addEventListener('click', () => {
        window.history.replaceState({}, document.title, window.location.pathname);
        redirectOverlay.classList.remove('active');
        errorScreen.classList.remove('active');
    });

    // Check query params for redirect logic
    function checkRedirect() {
        const urlParams = new URLSearchParams(window.location.search);
        const shortCode = urlParams.get('r');

        if (shortCode) {
            redirectOverlay.classList.add('active');
            const data = getMapping(shortCode);

            if (data) {
                // Found! Increment click and redirect
                incrementClicks(shortCode);
                redirectUrl.innerText = data.originalUrl;
                redirectUrl.href = data.originalUrl;
                
                setTimeout(() => {
                    window.location.href = data.originalUrl;
                }, 1500);
            } else {
                // Not Found!
                redirectStatus.style.display = 'none';
                errorScreen.classList.add('active');
            }
        }
    }

    // Form submission
    function handleFormSubmit(e) {
        e.preventDefault();
        let longUrl = urlInput.value.trim();

        if (!longUrl) {
            showError('Please enter a URL.');
            return;
        }

        // Auto prepend protocol if missing
        if (!/^https?:\/\//i.test(longUrl)) {
            longUrl = 'https://' + longUrl;
        }

        if (!isValidUrl(longUrl)) {
            showError('Please enter a valid URL (e.g., example.com).');
            return;
        }

        hideError();
        const shortCode = generateShortCode();
        saveUrlMapping(shortCode, longUrl);
        
        const shortUrl = window.location.origin + window.location.pathname + '?r=' + shortCode;
        
        // Display result
        shortenedUrlText.innerText = shortUrl;
        shortenedUrlText.href = shortUrl;
        resultCard.classList.add('visible');
        
        // Reset QR
        qrContainer.classList.remove('visible');
        qrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(shortUrl)}`;

        // Refresh list
        renderHistory();
        urlInput.value = '';
    }

    // Shortcode Generator (6 chars alphanumeric)
    function generateShortCode() {
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
        let code = '';
        for (let i = 0; i < 6; i++) {
            code += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        // Ensure uniqueness
        if (localStorage.getItem(code)) {
            return generateShortCode();
        }
        return code;
    }

    // URL Validation
    function isValidUrl(string) {
        try {
            new URL(string);
            return true;
        } catch (_) {
            return false;
        }
    }

    // Error handling
    function showError(msg) {
        errorMsg.innerText = msg;
        errorMsg.classList.add('visible');
        urlInput.focus();
    }

    function hideError() {
        errorMsg.classList.remove('visible');
    }

    // Storage logic
    function saveUrlMapping(shortCode, originalUrl) {
        const mappings = getAllMappings();
        mappings[shortCode] = {
            originalUrl,
            clicks: 0,
            date: new Date().toLocaleDateString(undefined, {
                month: 'short',
                day: 'numeric',
                year: 'numeric'
            })
        };
        localStorage.setItem('url_shortener_mappings', JSON.stringify(mappings));
    }

    function getMapping(shortCode) {
        const mappings = getAllMappings();
        return mappings[shortCode] || null;
    }

    function getAllMappings() {
        const data = localStorage.getItem('url_shortener_mappings');
        return data ? JSON.parse(data) : {};
    }

    function incrementClicks(shortCode) {
        const mappings = getAllMappings();
        if (mappings[shortCode]) {
            mappings[shortCode].clicks += 1;
            localStorage.setItem('url_shortener_mappings', JSON.stringify(mappings));
        }
    }

    function deleteMapping(shortCode) {
        const mappings = getAllMappings();
        delete mappings[shortCode];
        localStorage.setItem('url_shortener_mappings', JSON.stringify(mappings));
        renderHistory();
    }

    function clearAllHistory() {
        if (confirm('Are you sure you want to clear all shortened URLs?')) {
            localStorage.removeItem('url_shortener_mappings');
            renderHistory();
        }
    }

    // Toggle QR Code Display
    function toggleQrCode() {
        qrContainer.classList.toggle('visible');
    }

    // Copy to Clipboard Utility
    function copyToClipboard(text, btnElement) {
        navigator.clipboard.writeText(text).then(() => {
            const originalHtml = btnElement.innerHTML;
            btnElement.innerHTML = '📋 Copied!';
            btnElement.classList.add('success');
            
            setTimeout(() => {
                btnElement.innerHTML = originalHtml;
                btnElement.classList.remove('success');
            }, 2000);
        }).catch(err => {
            console.error('Failed to copy text: ', err);
        });
    }

    // Render history records
    function renderHistory() {
        const mappings = getAllMappings();
        const keys = Object.keys(mappings).reverse(); // show newest first

        if (keys.length === 0) {
            historyList.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">🔗</div>
                    <p>No shortened URLs yet</p>
                    <p style="font-size: 0.8rem; color: var(--text-muted);">Your history will appear here once you shorten a link.</p>
                </div>
            `;
            return;
        }

        historyList.innerHTML = '';
        keys.forEach(code => {
            const item = mappings[code];
            const shortUrl = window.location.origin + window.location.pathname + '?r=' + code;

            const historyItem = document.createElement('div');
            historyItem.className = 'history-item';
            historyItem.innerHTML = `
                <div class="history-info">
                    <div class="history-urls">
                        <a href="${shortUrl}" target="_blank" class="history-short">${shortUrl}</a>
                        <span class="history-long" title="${item.originalUrl}">${item.originalUrl}</span>
                    </div>
                    <div class="history-metadata">
                        <span>${item.date}</span>
                        <span class="history-clicks">
                            📊 ${item.clicks} ${item.clicks === 1 ? 'click' : 'clicks'}
                        </span>
                    </div>
                </div>
                <div class="history-actions">
                    <button class="btn-action btn-copy-history" data-url="${shortUrl}" title="Copy Link">📋</button>
                    <button class="btn-action btn-delete-history" data-code="${code}" title="Delete" style="color: var(--error);">🗑️</button>
                </div>
            `;

            // Copy button logic
            historyItem.querySelector('.btn-copy-history').addEventListener('click', function() {
                copyToClipboard(shortUrl, this);
            });

            // Delete button logic
            historyItem.querySelector('.btn-delete-history').addEventListener('click', function() {
                deleteMapping(code);
            });

            historyList.appendChild(historyItem);
        });
    }
});
