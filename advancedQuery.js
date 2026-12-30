const advancedForm = document.getElementById('advancedQueryForm');
const category = document.getElementById('queryCategory');
const title = document.getElementById('queryTitle');
const description = document.getElementById('queryDescription');
const locationSelect = document.getElementById('queryLocation');
const otherLocationField = document.getElementById('otherLocationField');
const otherLocation = document.getElementById('otherLocation');
const context = document.getElementById('queryContext');
const preview = document.getElementById('queryPreview');
const statusMessage = document.getElementById('queryStatus');
const submitButton = document.getElementById('pq_button');

function getLocation() {
    if (locationSelect.value === 'other') return otherLocation.value.trim();
    return locationSelect.selectedOptions[0]?.dataset.city || locationSelect.value;
}

function getCampus() {
    return locationSelect.selectedOptions[0]?.dataset.campus || '';
}

function hashtagPart(value) {
    return value.replace(/[^\p{L}\p{M}\p{N}]+/gu, '_').replace(/^_+|_+$/g, '');
}

function buildQueryMessage() {
    const location = getLocation().replace(/\s+/g, ' ');
    const campus = getCampus().replace(/\s+/g, ' ');
    const locationTag = hashtagPart(location);
    const campusTag = hashtagPart(campus);
    const tags = [category.value ? `#${category.value}` : '#Query'];
    if (locationTag) tags.push(`#Location_${locationTag}`);
    if (locationTag && campusTag) tags.push(`#Campus_${locationTag}_${campusTag}`);
    let message = [tags.join(' '), title.value.trim(), description.value.trim()].filter(Boolean).join('\n\n');
    if (location) message += `${message ? '\n\n' : ''}Location: ${location}`;
    if (campus) message += `${message ? '\n' : ''}Campus / DC: ${campus}`;
    if (context.value) message += `${message ? '\n' : ''}Context: ${context.value}`;
    return message;
}

function updatePreview() {
    const isOther = locationSelect.value === 'other';
    otherLocationField.hidden = !isOther;
    preview.textContent = buildQueryMessage();
}

advancedForm.addEventListener('input', updatePreview);
advancedForm.addEventListener('change', updatePreview);
advancedForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (!checkSubmissionCooldown('query')) return;
    statusMessage.textContent = '';
    if (Array.from(description.value.trim()).length < 20) {
        statusMessage.textContent = 'Please enter a description of at least 20 characters.';
        return;
    }

    const message = buildQueryMessage();
    if (message.length > maxChars) {
        statusMessage.textContent = `Your complete post must be ${maxChars} characters or fewer, including the title and hashtags.`;
        return;
    }

    submitButton.disabled = true;
    submitButton.textContent = 'Submitting...';
    let posted = false;
    try {
        const response = await fetch(host + '/postQuery', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message })
        });
        const result = await response.text();
        if (!response.ok || result !== 'Query Posted Successfully') {
            statusMessage.textContent = result || 'Query submission failed. Please try again.';
            return;
        }
        posted = true;
        markSubmissionSuccessful('query');
        statusMessage.classList.add('success');
        statusMessage.textContent = 'Query posted successfully. Opening Telegram...';
        window.setTimeout(() => { window.location.href = 'https://t.me/infy_queries'; }, 2000);
    } catch (error) {
        console.error('Query submission failed:', error);
        statusMessage.textContent = 'Could not confirm submission. Please check Telegram before trying again.';
    } finally {
        if (!posted) {
            submitButton.disabled = false;
            submitButton.textContent = 'Post query';
        }
    }
});

updatePreview();
