(() => {
    if (!window.storyEntryAllowed) return;

    const IMAGE_WIDTH = 1080;
    const IMAGE_HEIGHT = 1440;
    const STORY_FONT_SIZE = 42;
    const NORMAL_STORY_LIMIT = 2000;
    const SLIDES_PER_UPLOAD = 10;
    const API_ROOT = 'https://infy-stories-backend.vercel.app/api';
    const DARK_THEME_TEXT = '#F5F1E8';
    const LIGHT_THEME_TEXT = '#292725';

    const themes = [
        { name: 'Midnight', emoji: '\uD83D\uDDA4', background: '#111111', text: DARK_THEME_TEXT, accent: '#2563EB' },
        { name: 'Cocoa', emoji: '\uD83E\uDD0E', background: '#4A3028', text: DARK_THEME_TEXT, accent: '#C65D24' },
        { name: 'Burgundy', emoji: '\uD83C\uDF77', background: '#5A1725', text: DARK_THEME_TEXT, accent: '#D58A9A' },
        { name: 'Forest', emoji: '\uD83C\uDF32', background: '#17352D', text: DARK_THEME_TEXT, accent: '#8FB89F' },
        { name: 'Navy', emoji: '\uD83C\uDF0A', background: '#101D35', text: DARK_THEME_TEXT, accent: '#35B5A4' },
        { name: 'Plum', emoji: '\uD83D\uDC9C', background: '#351B35', text: DARK_THEME_TEXT, accent: '#C889B5' },
        { name: 'Ivory', emoji: '\uD83C\uDF3E', background: '#F7F3EA', text: LIGHT_THEME_TEXT, accent: '#315FE8' },
        { name: 'Blush', emoji: '\uD83C\uDF38', background: '#F7E4E4', text: LIGHT_THEME_TEXT, accent: '#C75C73' },
        { name: 'Sage Mist', emoji: '\uD83C\uDF3F', background: '#E4EEE5', text: LIGHT_THEME_TEXT, accent: '#39705A' },
        { name: 'Powder Blue', emoji: '\uD83E\uDE75', background: '#E3EFF5', text: LIGHT_THEME_TEXT, accent: '#168F96' },
        { name: 'Peach', emoji: '\uD83C\uDF51', background: '#F9E4D5', text: LIGHT_THEME_TEXT, accent: '#D56738' },
        { name: 'Lavender Mist', emoji: '\uD83E\uDEBB', background: '#ECE7F5', text: LIGHT_THEME_TEXT, accent: '#7561B5' },
    ];
    const standardThemes = [...themes];
    const backgroundCache = new Map();

    const form = document.getElementById('storyForm');
    const storyInput = document.getElementById('storyText');
    const ageGenderInput = document.getElementById('ageGender');
    const adminTimestampInput = document.getElementById('storyDateTime');
    const adminEntry = window.storyAdminEntry;
    const previewViewport = document.getElementById('previewViewport');
    const previewStage = document.getElementById('previewStage');
    const measurementHost = document.getElementById('measurementHost');
    const submitButton = document.getElementById('submitStory');
    const submitStatus = document.getElementById('submitStatus');
    const characterCount = document.getElementById('characterCount');
    const storyError = document.getElementById('storyError');
    const storyCompose = document.querySelector('.story-compose');
    const submitControls = document.querySelector('.story-submit-controls');
    const submissionSuccess = document.getElementById('submissionSuccess');
    const generateTitlesInput = document.getElementById('generateTitles');
    const MAX_TITLE_RETRIES = 1;
    const TITLE_TRANSITION_DELAY_MS = 1500;
    const titleSuggestions = document.getElementById('titleSuggestions');
    const titleGenerationStatus = document.getElementById('titleGenerationStatus');
    const titleOptions = document.getElementById('titleOptions');
    const titleForm = document.getElementById('titleForm');
    const customTitleInput = document.getElementById('customTitle');
    const customTitleCount = document.getElementById('customTitleCount');
    const MAX_TITLE_LENGTH = 40;
    const retryTitles = document.getElementById('retryTitles');
    const submitTitleButton = document.getElementById('submitTitle');
    const skipTitleButton = document.getElementById('skipTitle');
    const previewTabs = document.getElementById('previewTabs');
    const previewNavigation = document.querySelector('.preview-navigation');
    const paletteSettings = document.getElementById('paletteSettings');
    const randomPalette = document.getElementById('randomPaletteOne');
    let submittedStory;
    let selectedTheme = themes[Math.floor(Math.random() * themes.length)];
    let slides = [];
    let activeSlide = 0;
    let previewAnimation;
    let previewObserver;
    let adminTitleSlide;
    let adminTitleTheme = selectedTheme;
    let adminTitleRendering = false;
    const adminTitleInput = document.getElementById('adminTitleText');
    const adminTitleStage = document.getElementById('adminTitleStage');
    const adminTitleViewport = document.getElementById('adminTitleViewport');
    const downloadAdminTitleButton = document.getElementById('downloadAdminTitle');
    const adminTitleStatus = document.getElementById('adminTitleStatus');

    if (adminEntry) {
        storyInput.value = '$ ';
        document.getElementById('adminSettings').hidden = false;
        document.getElementById('adminTitleTool').hidden = false;
    }

    function setButtonPressed(container, selectedButton) {
        container.querySelectorAll('button').forEach(button => {
            button.setAttribute('aria-pressed', String(button === selectedButton));
        });
    }

    function buildThemeOptions(container = document.getElementById('themeOptions'), selected = selectedTheme, onSelect = theme => {
        selectedTheme = theme;
        document.getElementById('currentPalette').textContent = theme.name;
        applySlideColors();
    }) {
        container.replaceChildren();
        const orderedThemes = [...themes.filter(theme => theme.special), ...themes.filter(theme => !theme.special)];
        if (container.id === 'themeOptions') {
            container.style.setProperty('--palette-columns', Math.ceil(orderedThemes.filter(theme => !theme.special).length / 2));
            document.getElementById('currentPalette').textContent = selected.name;
        }
        orderedThemes.forEach(theme => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = theme.special ? 'theme-option special-theme-option' : 'theme-option';
            button.dataset.themeName = theme.name;
            button.disabled = container.id === 'themeOptions' && (submitButton.disabled || form.hidden);
            button.title = `${theme.name} theme`;
            button.setAttribute('aria-label', `${theme.name} theme`);
            button.setAttribute('aria-pressed', String(theme === selected));

            const preview = document.createElement('span');
            preview.className = 'theme-chip';
            preview.style.backgroundColor = theme.background;
            preview.style.color = theme.text;
            if (container.id !== 'themeOptions') preview.style.borderBottom = `4px solid ${theme.accent}`;
            preview.textContent = theme.emoji;
            preview.setAttribute('aria-hidden', 'true');
            if (theme.special) {
                button.style.setProperty('--special-accent', theme.accent);
                preview.classList.add('special-theme-chip');
                preview.style.backgroundImage = `url(${drawBackground(theme)})`;
                const mark = document.createElement('span');
                mark.className = 'special-theme-mark';
                mark.textContent = theme.emoji;
                const label = document.createElement('span');
                label.className = 'special-theme-label';
                label.textContent = theme.name;
                preview.replaceChildren(mark, label);
            }
            button.append(preview);
            button.addEventListener('click', () => {
                setButtonPressed(container, button);
                onSelect(theme);
            });
            container.appendChild(button);
        });
    }

    function syncPaletteSelection() {
        const container = document.getElementById('themeOptions');
        const selected = [...container.querySelectorAll('button')].find(button => button.dataset.themeName === selectedTheme.name);
        setButtonPressed(container, selected);
        document.getElementById('currentPalette').textContent = selectedTheme.name;
    }

    function setPaletteDisabled(disabled) {
        randomPalette.disabled = disabled;
        document.querySelectorAll('#themeOptions button').forEach(button => { button.disabled = disabled; });
    }

    async function loadSpecialThemes() {
        try {
            const response = await fetch('../../special_themes/themes.json', { cache: 'no-cache' });
            if (!response.ok) throw new Error('Special theme registry is unavailable');
            const registry = await response.json();
            const names = new Set(standardThemes.map(theme => theme.name));
            const schedules = [];
            for (const entry of Array.isArray(registry.themes) ? registry.themes : []) {
                const from = Date.parse(entry?.from);
                const to = Date.parse(entry?.to);
                if (!entry || typeof entry.name !== 'string' || !entry.name.trim() || entry.name.length > 32
                        || names.has(entry.name) || typeof entry.emoji !== 'string'
                        || ![entry.background, entry.text, entry.accent].every(color => /^#[0-9a-f]{6}$/i.test(color))
                        || !Number.isFinite(from) || !Number.isFinite(to) || to < from) continue;
                names.add(entry.name);
                schedules.push({ from, to, theme: {
                    name: entry.name, emoji: entry.emoji, background: entry.background,
                    text: entry.text, accent: entry.accent, decoration: entry.decoration, special: true,
                } });
            }
            let refreshTimer;
            function refresh() {
                clearTimeout(refreshTimer);
                const now = Date.now();
                const active = schedules.filter(schedule => schedule.from <= now && now <= schedule.to);
                themes.splice(0, themes.length, ...standardThemes, ...active.map(schedule => schedule.theme));
                if (!themes.includes(selectedTheme)) {
                    selectedTheme = standardThemes[0];
                    if (!submittedStory) applySlideColors();
                }
                buildThemeOptions();
                if (adminEntry) {
                    if (!themes.includes(adminTitleTheme)) adminTitleTheme = standardThemes[0];
                    buildThemeOptions(document.getElementById('adminTitleThemes'), adminTitleTheme, theme => {
                        adminTitleTheme = theme;
                        updateAdminTitlePreview();
                    });
                    updateAdminTitlePreview();
                }
                const next = Math.min(...schedules.flatMap(schedule => [schedule.from, schedule.to + 1]).filter(date => date > now));
                if (Number.isFinite(next)) refreshTimer = setTimeout(refresh, Math.min(next - now, 2147483647));
            }
            refresh();
            window.addEventListener('focus', refresh);
        } catch (error) {
            console.warn('Special themes could not be loaded.', error);
        }
    }

    function applySlideColors() {
        slides.forEach(slide => {
            slide.style.backgroundColor = selectedTheme.background;
            slide.style.color = selectedTheme.text;
            slide.style.setProperty('--slide-accent', selectedTheme.accent);
            slide.style.setProperty('--slide-background', selectedTheme.background);
            applySlideBackground(slide);
        });
    }

    function drawBackground(theme) {
        if (backgroundCache.has(theme.name)) return backgroundCache.get(theme.name);
        const canvas = document.createElement('canvas');
        canvas.width = IMAGE_WIDTH;
        canvas.height = IMAGE_HEIGHT;
        const context = canvas.getContext('2d');
        context.scale(3, 3);
        context.strokeStyle = theme.accent;
        context.fillStyle = theme.accent;
        context.lineWidth = 0.8;
        context.lineCap = 'round';
        const stroke = (path, opacity = 0.65) => {
            context.globalAlpha = opacity;
            context.stroke(new Path2D(path));
        };
        const fill = (path, opacity = 0.25) => {
            context.globalAlpha = opacity;
            context.fill(new Path2D(path));
        };
        const colorFill = (path, color, opacity = 1) => {
            context.save();
            context.fillStyle = color;
            fill(path, opacity);
            context.restore();
        };
        const colorStroke = (path, color, opacity = 0.8, width = 0.8) => {
            context.save();
            context.strokeStyle = color;
            context.lineWidth = width;
            stroke(path, opacity);
            context.restore();
        };
        const sprig = (x, y, rotation, scale, filled = false) => {
            context.save();
            context.translate(x, y);
            context.rotate(rotation);
            context.scale(scale, scale);
            stroke('M 0 130 Q -22 70 -9 0');
            const leaves = [
                'M -9 35 Q -34 14 -25 -14 Q -4 5 -9 35 Z',
                'M -11 60 Q 13 33 12 8 Q -14 22 -11 60 Z',
                'M -9 84 Q -46 65 -43 36 Q -17 48 -9 84 Z',
                'M -2 106 Q 20 78 20 52 Q -7 67 -2 106 Z',
            ];
            leaves.forEach(path => {
                if (filled) fill(path, 0.45);
                stroke(path, filled ? 0.7 : 0.6);
            });
            stroke('M -9 35 L -25 -14 M -11 60 L 12 8 M -9 84 L -43 36 M -2 106 L 20 52', 0.45);
            context.restore();
        };

        switch (theme.decoration || theme.name) {
        case 'christmas':
            for (let branch = 0; branch < 25; branch++) {
                const branchX = branch * 15;
                colorFill(`M ${branchX - 10} 0 L ${branchX + 8} 0 L ${branchX + 3} 12 L ${branchX} 7 L ${branchX - 6} 18 Z`, branch % 2 ? '#47876A' : '#27614D', 0.95);
                colorStroke(`M ${branchX - 2} 0 L ${branchX - 3} 12`, '#AAC9AD', 0.6);
            }
            colorStroke('M 0 12 Q 90 23 180 12 T 360 12', '#EAC87F', 0.85);
            [30, 78, 126, 174, 222, 270, 318].forEach((lightX, index) => {
                const lightY = 12 + Math.sin(lightX / 57) * 5;
                colorFill(`M ${lightX - 2} ${lightY} a 2.5 3 0 1 0 5 0 a 2.5 3 0 1 0 -5 0`, index % 2 ? '#E6B75E' : '#F6E8C4');
            });
            [[257, 34, 10, '#D76A65'], [291, 46, 9, '#DDB96A']].forEach(([x, y, radius, color]) => {
                colorStroke(`M ${x} 12 L ${x} ${y - radius}`, '#DDB96A', 0.8);
                colorFill(`M ${x - radius} ${y} a ${radius} ${radius} 0 1 0 ${radius * 2} 0 a ${radius} ${radius} 0 1 0 ${-radius * 2} 0`, color);
                colorStroke(`M ${x - radius + 3} ${y - 2} Q ${x} ${y + 3} ${x + radius - 3} ${y - 2}`, '#FFF0D1', 0.8);
                colorFill(`M ${x - 4} ${y - radius - 2} h 8 v 4 h -8 Z`, '#EAD29A');
            });
            colorFill('M 330 20 L 316 38 L 322 38 L 310 51 L 318 51 L 306 64 L 354 64 L 342 51 L 350 51 L 338 38 L 344 38 Z', '#43866B');
            colorFill('M 330 20 L 330 64 L 354 64 L 342 51 L 350 51 L 338 38 L 344 38 Z', '#285C49');
            colorFill('M 330 12 L 332 18 L 339 18 L 334 22 L 336 29 L 330 25 L 324 29 L 326 22 L 321 18 L 328 18 Z', '#F3CF7A');
            colorStroke('M 321 37 Q 331 43 340 37 M 316 49 Q 330 56 346 49 M 312 59 Q 330 65 349 59', '#E8C783', 0.9);
            colorFill('M 327 64 h 6 v 7 h -6 Z', '#BC8451');
            colorFill('M 7 423 h 16 v 19 h -16 Z M 338 413 h 15 v 18 h -15 Z', '#D76865');
            colorFill('M 5 419 h 20 v 5 h -20 Z M 336 409 h 19 v 5 h -19 Z', '#E69B79');
            colorStroke('M 15 419 V 442 M 7 433 H 23 M 345 409 V 431 M 338 422 H 353', '#F5D99A', 1, 1.8);
            colorStroke('M 15 420 C 3 414 10 408 15 418 C 19 407 27 413 15 420', '#F5D99A', 0.9);
            colorStroke('M 349 84 L 349 148 M 9 336 L 9 392', '#DDB96A', 0.35);
            colorFill('M 0 474 Q 80 466 150 476 T 360 474 L 360 480 L 0 480 Z', '#346D54', 0.75);
            break;
        case 'new-year':
            [[320, 31, 31, '#F1CF82'], [267, 13, 19, '#78C9C4'], [13, 424, 12, '#EF9B8C']].forEach(([centerX, centerY, radius, color]) => {
                for (let ray = 0; ray < 16; ray++) {
                    const angle = ray * Math.PI / 8;
                    const innerX = centerX + Math.cos(angle) * radius * 0.28;
                    const innerY = centerY + Math.sin(angle) * radius * 0.28;
                    const outerX = centerX + Math.cos(angle) * radius;
                    const outerY = centerY + Math.sin(angle) * radius;
                    colorStroke(`M ${innerX} ${innerY} Q ${outerX} ${innerY} ${outerX} ${outerY}`, color, 0.85, ray % 2 ? 0.8 : 1.3);
                    colorFill(`M ${outerX - 1} ${outerY} a 1.2 1.2 0 1 0 2.4 0 a 1.2 1.2 0 1 0 -2.4 0`, color, 0.9);
                }
                colorFill(`M ${centerX} ${centerY - 4} L ${centerX + 3} ${centerY} L ${centerX} ${centerY + 4} L ${centerX - 3} ${centerY} Z`, '#FFF5D6');
            });
            [18, 53, 91, 131, 175, 215].forEach((x, index) => {
                const color = ['#F1CF82', '#78C9C4', '#EF9B8C'][index % 3];
                colorStroke(`M ${x} 6 l 4 5 M ${x + 12} 12 l -2 4`, color, 0.8, 1.6);
            });
            [[350, 91], [9, 183], [351, 254], [11, 354], [350, 393]].forEach(([x, y], index) => {
                const color = index % 2 ? '#78C9C4' : '#F1CF82';
                colorStroke(`M ${x - 3} ${y} H ${x + 3} M ${x} ${y - 3} V ${y + 3}`, color, 0.7, 1);
                colorStroke(`M ${x} ${y + 15} q -6 5 0 10 q 6 5 0 10`, '#EF9B8C', 0.55);
            });
            colorStroke('M 4 472 Q 93 465 178 474 T 356 472 M 5 476 Q 90 470 175 478 T 355 476', '#F1CF82', 0.55);
            break;
        case 'sankranthi':
            colorStroke('M 0 6 Q 180 20 360 6', '#A95E28', 0.75);
            for (let leaf = 0; leaf < 17; leaf++) {
                const leafX = 9 + leaf * 22;
                const leafY = 7 + Math.sin(leafX * Math.PI / 360) * 6;
                colorFill(`M ${leafX} ${leafY} Q ${leafX - 7} ${leafY + 8} ${leafX} ${leafY + 16} Q ${leafX + 7} ${leafY + 8} ${leafX} ${leafY}`, leaf % 2 ? '#509D64' : '#2A7B58');
                colorStroke(`M ${leafX} ${leafY + 2} v 10`, '#D9E5A1', 0.7, 0.6);
                colorFill(`M ${leafX + 9} ${leafY + 2} a 3 3 0 1 0 6 0 a 3 3 0 1 0 -6 0`, '#E9A43D');
            }
            [[326, 38, 19, '#DA6651', '#F5BC4D'], [266, 30, 13, '#268D91', '#86CDB6']].forEach(([x, y, size, color, alternate]) => {
                colorFill(`M ${x} ${y - size} L ${x + size} ${y} L ${x} ${y + size} L ${x - size} ${y} Z`, color);
                colorFill(`M ${x} ${y - size} L ${x + size} ${y} L ${x} ${y + size} Z`, alternate);
                colorStroke(`M ${x} ${y - size} V ${y + size} M ${x - size} ${y} Q ${x} ${y - 6} ${x + size} ${y}`, '#FFF4D8', 0.9);
                colorStroke(`M ${x} ${y + size} Q ${x + 22} ${y + size + 8} 347 ${y + size + 32} Q 335 ${y + size + 48} 351 ${y + size + 62}`, '#A45D3D', 0.7);
                colorFill(`M ${x + 7} ${y + size + 4} l 8 -3 l -2 9 Z`, '#D66B65', 0.9);
            });
            colorStroke('M 350 341 Q 340 389 350 445 M 12 383 Q 18 405 12 424', '#4D8B5C', 0.9, 2);
            [354, 374, 394, 414].forEach(y => {
                colorStroke(`M 345 ${y} L 353 ${y - 1}`, '#967337', 0.9, 1.2);
                colorFill(`M 347 ${y + 5} Q 330 ${y - 11} 338 ${y - 22} Q 348 ${y - 10} 347 ${y + 5} Z`, '#79AA61', 0.8);
            });
            colorFill('M 6 425 Q 3 433 8 442 L 21 442 Q 26 433 22 425 Z', '#BF6346');
            colorFill('M 5 423 Q 14 418 24 423 L 23 427 L 5 427 Z', '#E6AA65');
            colorStroke('M 7 433 Q 15 438 22 433', '#FFF1CE', 0.95, 1.5);
            [[25, '#DD8D43'], [18, '#C8646C'], [10, '#40958B']].forEach(([radius, color]) => {
                colorStroke(`M -3 ${480 - radius} A ${radius} ${radius} 0 0 1 ${radius - 3} 480`, color, 0.9, 2);
            });
            colorStroke('M 0 477 L 360 477', '#DDA84C', 0.6, 2);
            break;
        case 'diwali':
            [[329, 39, 0.85], [18, 431, 0.6]].forEach(([x, y, scale]) => {
                context.save();
                context.translate(x, y);
                context.scale(scale, scale);
                fill('M -17 0 Q 0 20 17 0 Z', 0.18);
                stroke('M -17 0 Q 0 20 17 0 M -18 0 Q 0 -5 18 0', 0.85);
                fill('M 0 -5 C -9 -12 1 -19 1 -26 C 12 -16 8 -8 0 -5 Z', 0.8);
                stroke('M -9 5 Q 0 10 9 5', 0.45);
                context.restore();
            });
            stroke('M 250 8 Q 300 24 350 8 M 350 72 L 350 117 M 10 358 L 10 405', 0.3);
            [[265, 13], [290, 18], [315, 18], [340, 13]].forEach(([x, y]) => {
                fill(`M ${x} ${y} Q ${x - 3} ${y + 6} ${x} ${y + 9} Q ${x + 3} ${y + 6} ${x} ${y}`, 0.6);
            });
            stroke('M 347 134 L 353 134 M 350 131 L 350 137 M 10 342 L 16 342 M 13 339 L 13 345', 0.4);
            break;
        case 'Midnight':
            [[360, 0, 0], [0, 480, Math.PI]].forEach(([x, y, rotation]) => {
                context.save();
                context.translate(x, y);
                context.rotate(rotation);
                for (let line = 0; line < 34; line++) {
                    const offset = line * 1.8;
                    context.lineWidth = 0.6 + line % 3;
                    stroke(`M ${-72 + offset} -5 Q ${-88 + offset} 18 ${-66 + offset} ${47 + line % 7 * 3}`, 0.18 + line % 5 * 0.1);
                }
                context.restore();
            });
            fill('M 0 28 L 95 28 L 68 36 Z', 0.12);
            break;
        case 'Cocoa':
            fill('M 238 0 C 225 54 306 47 360 86 L 360 0 Z', 0.19);
            fill('M 0 382 C 31 405 9 456 86 480 L 0 480 Z', 0.55);
            fill('M 214 480 C 219 422 286 457 303 414 Q 327 365 360 377 L 360 480 Z', 0.26);
            context.strokeStyle = theme.text;
            stroke('M 310 131 Q 306 72 346 23 M 317 98 C 278 66 304 42 346 23 C 350 61 341 78 317 98 M 317 98 Q 329 62 346 23', 0.65);
            context.strokeStyle = theme.accent;
            stroke('M 181 480 C 199 437 255 466 274 480', 0.65);
            break;
        case 'Burgundy':
            fill('M 282 0 C 282 27 322 48 360 34 L 360 0 Z', 0.25);
            fill('M 0 362 C 50 372 18 447 92 480 L 0 480 Z', 0.27);
            fill('M 246 480 C 269 423 319 417 360 384 L 360 480 Z', 0.23);
            sprig(346, 35, -0.22, 0.72);
            stroke('M 171 480 C 193 421 250 469 289 446 S 325 445 363 437', 0.5);
            break;
        case 'Forest':
            fill('M 308 0 Q 348 17 336 72 T 360 146 L 360 0 Z', 0.33);
            fill('M 0 326 C 18 359 43 340 47 386 C 50 434 118 441 125 480 L 0 480 Z', 0.19);
            fill('M 201 480 C 207 432 291 466 280 414 C 270 372 336 391 360 315 L 360 480 Z', 0.29);
            sprig(318, 45, -0.3, 0.9, true);
            break;
        case 'Navy':
            fill('M 321 0 C 266 29 292 61 325 66 Q 344 74 360 120 L 360 0 Z', 0.21);
            fill('M 240 480 C 261 442 292 470 302 438 Q 313 405 360 415 L 360 480 Z', 0.2);
            stroke('M 309 -5 C 271 29 295 70 320 87 S 342 126 360 156', 0.8);
            break;
        case 'Plum':
            fill('M 274 0 C 266 37 330 32 314 67 C 304 87 345 106 360 145 L 360 0 Z', 0.31);
            fill('M 0 279 C 34 304 12 347 31 375 C 51 405 21 440 79 480 L 0 480 Z', 0.31);
            fill('M 227 480 Q 268 412 307 444 Q 336 421 360 396 L 360 480 Z', 0.37);
            sprig(316, 50, -0.25, 0.85);
            break;
        case 'Ivory':
            fill('M 256 0 Q 272 34 314 36 Q 342 45 360 93 L 360 0 Z', 0.13);
            fill('M 0 305 C 42 338 11 394 48 426 Q 62 461 117 480 L 0 480 Z', 0.2);
            fill('M 283 480 Q 293 425 360 398 L 360 480 Z', 0.12);
            sprig(297, 98, -0.58, 0.78);
            stroke('M 182 480 C 201 432 244 465 278 456 S 328 440 363 425', 0.55);
            break;
        case 'Blush':
            fill('M 287 0 C 265 36 328 49 319 81 Q 341 103 360 120 L 360 0 Z', 0.18);
            fill('M 0 359 C 37 375 17 424 64 449 Q 84 462 95 480 L 0 480 Z', 0.2);
            fill('M 259 480 Q 299 423 360 421 L 360 480 Z', 0.14);
            sprig(335, 45, -0.15, 0.77);
            stroke('M 211 480 Q 226 443 274 458 T 363 433 M 347 114 Q 316 127 325 157', 0.55);
            break;
        case 'Sage Mist':
            fill('M 316 0 C 345 28 325 54 349 85 L 360 109 L 360 0 Z', 0.17);
            fill('M 0 325 C 31 340 18 378 52 407 Q 42 450 106 480 L 0 480 Z', 0.15);
            fill('M 225 480 C 254 451 285 465 290 421 Q 299 390 360 363 L 360 480 Z', 0.17);
            sprig(321, 35, -0.4, 0.95, true);
            stroke('M 237 480 Q 259 442 306 428 T 363 394', 0.55);
            break;
        case 'Lavender Mist':
            fill('M 277 0 C 233 40 304 47 315 78 Q 331 96 360 108 L 360 0 Z', 0.16);
            fill('M 0 283 C 32 314 7 351 26 385 C 50 424 33 457 83 480 L 0 480 Z', 0.2);
            fill('M 221 480 C 249 438 288 471 314 438 Q 330 425 360 442 L 360 480 Z', 0.18);
            [[309, 153, 13], [328, 198, 7], [289, 109, 3], [299, 119, 2]].forEach(([x, y, size]) => {
                fill(`M ${x} ${y - size} Q ${x} ${y} ${x + size / 2} ${y} Q ${x} ${y} ${x} ${y + size} Q ${x} ${y} ${x - size / 2} ${y} Q ${x} ${y} ${x} ${y - size}`, 0.8);
            });
            stroke('M 0 305 C 31 331 19 366 2 389 M 241 480 Q 284 437 323 479', 0.75);
            break;
        case 'Peach':
            fill('M 290 0 Q 320 39 360 44 L 360 0 Z', 0.14);
            fill('M 0 322 C 29 359 7 407 43 430 Q 66 456 110 480 L 0 480 Z', 0.22);
            fill('M 224 480 C 253 458 248 411 292 408 Q 330 413 360 383 L 360 480 Z', 0.14);
            sprig(317, 45, 0.18, 0.87);
            stroke('M 244 480 Q 260 439 296 410 M 255 121 Q 307 105 325 55', 0.6);
            break;
        case 'Powder Blue':
            fill('M 323 0 C 302 25 345 44 337 68 Q 335 81 360 95 L 360 0 Z', 0.16);
            fill('M 0 332 C 42 352 7 403 41 425 Q 72 447 92 480 L 0 480 Z', 0.2);
            fill('M 229 480 Q 258 453 265 421 C 275 382 330 390 360 345 L 360 480 Z', 0.18);
            stroke('M 313 -5 C 285 34 337 62 345 87 S 351 106 362 115', 0.85);
            break;
        }
        context.fillStyle = theme.text;
        context.globalAlpha = 0.035;
        for (let grain = 0; grain < 6500; grain++) {
            const x = (grain * 73.37) % 360;
            const y = (grain * 137.51) % 480;
            context.fillRect(x, y, 0.35, 0.35);
        }
        const image = canvas.toDataURL('image/png');
        backgroundCache.set(theme.name, image);
        return image;
    }

    function applySlideBackground(slide) {
        slide.querySelector('.story-background').src = drawBackground(selectedTheme);
    }

    buildThemeOptions();
    randomPalette.addEventListener('click', () => {
        const alternatives = themes.filter(theme => theme !== selectedTheme);
        selectedTheme = alternatives[Math.floor(Math.random() * alternatives.length)];
        syncPaletteSelection();
        applySlideColors();
    });
    function createSlide(index) {
        const slide = document.createElement('article');
        slide.className = 'story-slide';
        slide.style.setProperty('--story-font-size', `${STORY_FONT_SIZE}px`);
        slide.style.setProperty('--story-font-size-css', `${STORY_FONT_SIZE / 3}px`);
        slide.style.backgroundColor = selectedTheme.background;
        slide.style.color = selectedTheme.text;
        slide.style.setProperty('--slide-accent', selectedTheme.accent);

        const overlay = document.createElement('img');
        overlay.className = 'story-background';
        overlay.alt = '';
        overlay.setAttribute('aria-hidden', 'true');
        slide.appendChild(overlay);
        applySlideBackground(slide);

        const header = document.createElement('div');
        header.className = 'story-brand';
        const logo = document.createElement('i');
        logo.className = 'fas fa-infinity story-brand-logo';
        logo.setAttribute('aria-hidden', 'true');
        const brand = document.createElement('span');
        brand.className = 'story-brand-name';
        brand.textContent = 'INFY STORIES';
        header.append(logo, brand);

        const body = document.createElement('div');
        body.className = 'story-body';

        const footer = document.createElement('div');
        footer.className = 'story-footer';
        const divider = document.createElement('div');
        divider.className = 'story-divider';
        const leftLine = document.createElement('span');
        leftLine.className = 'story-divider-line';
        const dots = document.createElement('span');
        dots.className = 'story-divider-dots';
        for (let dotIndex = 0; dotIndex < 3; dotIndex++) {
            dots.appendChild(document.createElement('i'));
        }
        const rightLine = document.createElement('span');
        rightLine.className = 'story-divider-line';
        divider.append(leftLine, dots, rightLine);

        const footerRow = document.createElement('div');
        footerRow.className = 'story-footer-row';
        const timestamp = document.createElement('span');
        timestamp.className = 'story-timestamp';
        timestamp.textContent = index === 0 ? getFormattedTimestamp() : '';
        const page = document.createElement('span');
        page.className = 'story-slide-number';
        page.textContent = '01';
        footerRow.append(timestamp);
        footer.append(divider, footerRow);
        slide.append(header);
        slide.append(body);
        slide.append(footer);
        slide.append(page);
        return slide;
    }

    function getStoryDate() {
        if (adminEntry && adminTimestampInput.value) {
            const selectedDate = new Date(`${adminTimestampInput.value}+05:30`);
            if (!Number.isNaN(selectedDate.getTime())) return selectedDate;
        }
        return new Date();
    }

    function getFormattedTimestamp(date = getStoryDate()) {
        const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
            timeZone: 'Asia/Kolkata',
            day: 'numeric',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            hour12: true,
        }).formatToParts(date).map(part => [part.type, part.value]));
        const day = Number(parts.day);
        const suffix = day % 100 >= 11 && day % 100 <= 13
            ? 'th'
            : ({ 1: 'st', 2: 'nd', 3: 'rd' }[day % 10] || 'th');
        return `${day}${suffix} ${parts.month} ${parts.year} \u2014 ${parts.hour}:${parts.minute} ${parts.dayPeriod.toUpperCase()}`;
    }

    function paginateStory(text) {
        measurementHost.replaceChildren();
        const result = [];
        let slide = createSlide(0);
        let body = slide.querySelector('.story-body');
        let content = document.createTextNode('');
        body.appendChild(content);
        measurementHost.appendChild(slide);
        result.push(slide);

        const tokens = text.match(/\s*\S+/gu) || [];
        tokens.forEach(token => {
            if (!content.length) token = token.trimStart();
            const previousLength = content.length;
            content.appendData(token);
            if (body.scrollHeight > body.clientHeight + 1 && body.textContent.trim()) {
                content.deleteData(previousLength, token.length);
                slide = createSlide(result.length);
                body = slide.querySelector('.story-body');
                content = document.createTextNode(token.trimStart());
                body.appendChild(content);
                measurementHost.appendChild(slide);
                result.push(slide);
            }
        });

        const total = result.length;
        result.forEach((current, index) => {
            const page = current.querySelector('.story-slide-number');
            page.textContent = String(index + 1).padStart(2, '0');
            page.setAttribute('aria-label', `Slide ${index + 1} of ${total}`);
        });
        return result;
    }

    function storyTextForPreview() {
        const story = storyInput.value.replace(/^\$+/, '').trim();
        const ageGender = ageGenderInput.value.trim();
        return [ageGender, story].filter(Boolean).join('\n\n');
    }

    function setPreviewScale() {
        const scale = previewViewport.clientWidth / 360;
        previewStage.style.transform = `scale(${scale})`;
    }

    function showSlide(index, direction = 0) {
        if (!slides.length) return;
        previewAnimation?.cancel();
        previewAnimation = null;
        const previousSlide = activeSlide;
        activeSlide = Math.max(0, Math.min(index, slides.length - 1));
        previewStage.replaceChildren(slides[activeSlide]);
        document.getElementById('slidePosition').textContent = `${activeSlide + 1} / ${slides.length}`;
        document.getElementById('previousSlide').disabled = activeSlide === 0;
        document.getElementById('nextSlide').disabled = activeSlide === slides.length - 1;
        setPreviewScale();
        if (direction && activeSlide !== previousSlide && previewStage.animate
                && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            previewAnimation = previewStage.animate(
                [{ translate: `${direction * 20}px 0`, opacity: 0.7 }, { translate: '0 0', opacity: 1 }],
                { duration: 180, easing: 'ease-out' }
            );
        }
    }

    function updatePreview() {
        const text = storyTextForPreview();
        slides = paginateStory(text);
        applySlideColors();
        showSlide(Math.min(activeSlide, slides.length - 1));
    }

    function updateCharacterCount() {
        const characters = Array.from(storyInput.value).length;
        const adminStory = storyInput.value.startsWith('$');
        if (!adminStory && characters > NORMAL_STORY_LIMIT) {
            storyInput.value = Array.from(storyInput.value).slice(0, NORMAL_STORY_LIMIT).join('');
        }
        const currentLength = Array.from(storyInput.value).length;
        characterCount.textContent = storyInput.value.startsWith('$')
            ? `${currentLength} characters`
            : `${NORMAL_STORY_LIMIT - currentLength} characters remaining`;
        storyError.textContent = '';
        updatePreview();
    }

    storyInput.addEventListener('input', updateCharacterCount);
    ageGenderInput.addEventListener('input', updatePreview);
    adminTimestampInput.addEventListener('input', updatePreview);
    document.getElementById('previousSlide').addEventListener('click', () => showSlide(activeSlide - 1, -1));
    document.getElementById('nextSlide').addEventListener('click', () => showSlide(activeSlide + 1, 1));
    if ('ResizeObserver' in window) {
        previewObserver = new ResizeObserver(setPreviewScale);
        previewObserver.observe(previewViewport);
    } else {
        window.addEventListener('resize', setPreviewScale);
    }

    async function renderJpeg(slide) {
        if (!window.html2canvas) throw new Error('Image renderer did not load. Check your connection and try again.');
        await document.fonts.ready;
        await Promise.all(Array.from(slide.querySelectorAll('img'))
            .filter(image => !image.hidden && (!image.complete || !image.naturalWidth))
            .map(image => image.decode()));
        const originalParent = slide.parentNode;
        const originalNextSibling = slide.nextSibling;
        measurementHost.appendChild(slide);
        try {
            const canvas = await window.html2canvas(slide, {
                backgroundColor: null,
                scale: IMAGE_WIDTH / 360,
                width: 360,
                height: IMAGE_HEIGHT / (IMAGE_WIDTH / 360),
                logging: false,
            });
            return await new Promise((resolve, reject) => {
                canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Could not render this slide. Please try again.')), 'image/jpeg', 0.84);
            });
        } finally {
            if (originalParent) {
                originalParent.insertBefore(slide, originalNextSibling);
            } else {
                slide.remove();
            }
        }
    }

    function storyForSubmission() {
        return storyInput.value.trim();
    }

    function createUploadBatches(totalSlides) {
        return Math.ceil(totalSlides / SLIDES_PER_UPLOAD);
    }

    function setSubmittingMessage(message) {
        submitButton.textContent = message;
    }

    function updateSubmitButtonLabel() {
        submitButton.textContent = generateTitlesInput.checked ? 'Generate Titles' : 'Submit Story';
    }

    function revealPanel(panel) {
        panel.focus({ preventScroll: true });
        const bounds = panel.getBoundingClientRect();
        if (bounds.top < 0 || bounds.bottom > window.innerHeight) {
            panel.scrollIntoView({ behavior: 'instant', block: 'start' });
        }
    }

    async function apiJson(path, options, timeout = 60000) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeout);
        try {
            const headers = new Headers(options.headers || {});
            if (adminEntry) {
                const key = sessionStorage.getItem('infy:adminKey');
                if (!key) throw new Error('Admin session expired. Please unlock admin access again.');
                headers.set('Authorization', `Bearer ${key}`);
            }
            const response = await fetch(`${API_ROOT}/${path}`, { ...options, headers, signal: controller.signal });
            const result = await response.json();
            if (!response.ok) {
                if (response.status === 401 && adminEntry) {
                    sessionStorage.removeItem('infy:adminKey');
                    sessionStorage.setItem('infy:adminPrompt', '1');
                    window.location.href = '../../admin.html';
                }
                throw Object.assign(new Error(result.error || 'Request failed. Please try again later.'), { httpStatus: response.status, reason: result.reason });
            }
            return result;
        } catch (error) {
            if (error.name === 'AbortError') throw new Error('Request timed out. Please try again later.');
            throw error;
        } finally {
            clearTimeout(timer);
        }
    }

    function syncTitleStatus(snapshot) {
        if (snapshot !== submittedStory) return;
        if (!snapshot.generateTitles || snapshot.storySent || snapshot.sending || snapshot.preparingTitles) {
            titleSuggestions.hidden = true;
            return;
        }
        titleSuggestions.hidden = false;
        const loading = Boolean(snapshot.preparationPending || snapshot.titlesLoading);
        titleGenerationStatus.textContent = snapshot.preparationPending
            ? 'Preparing title suggestions...'
            : snapshot.titlesLoading ? 'Generating title suggestions...' : snapshot.titleError || '';
        titleGenerationStatus.hidden = !titleGenerationStatus.textContent;
        retryTitles.hidden = !snapshot.intent || !snapshot.titleError || (snapshot.titleRetries || 0) >= MAX_TITLE_RETRIES;
        retryTitles.disabled = loading || !snapshot.intent;
        titleForm.hidden = false;
        titleOptions.closest('fieldset').hidden = !snapshot.titles;
        titleOptions.querySelectorAll('input').forEach(radio => {
            radio.disabled = loading || Boolean(snapshot.uploadAttempted);
        });
        customTitleInput.disabled = loading || Boolean(snapshot.uploadAttempted);
        submitTitleButton.disabled = !snapshot.selectedTitle || loading;
        skipTitleButton.disabled = loading;
    }

    function createThemedSlide(theme) {
        const slide = createSlide(0);
        slide.style.backgroundColor = theme.background;
        slide.style.color = theme.text;
        slide.style.setProperty('--slide-accent', theme.accent);
        slide.style.setProperty('--slide-background', theme.background);
        slide.querySelector('.story-background').src = drawBackground(theme);
        slide.querySelector('.story-footer').remove();
        slide.querySelector('.story-slide-number').remove();
        return slide;
    }

    function createTitleSlide(snapshot, title) {
        const slide = createThemedSlide(snapshot.theme);
        slide.classList.add('story-title-slide');
        if (snapshot.customTitle) slide.classList.add('story-custom-title-slide');
        const body = slide.querySelector('.story-body');
        body.className = 'story-title-body';
        const heading = document.createElement('h1');
        heading.className = 'story-title-text';
        heading.textContent = title;
        const accent = document.createElement('div');
        accent.className = 'story-title-accent';
        body.append(heading, accent);
        return slide;
    }

    function createClosingSlide(theme) {
        const slide = createThemedSlide(theme);
        slide.classList.add('story-closing-slide');
        const body = slide.querySelector('.story-body');
        body.className = 'story-closing-body';

        const content = document.createElement('div');
        content.className = 'story-closing-content';
        const icon = document.createElement('img');
        icon.className = 'story-closing-icon';
        icon.alt = '';
        icon.setAttribute('aria-hidden', 'true');
        const iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">
            <g fill="none" stroke="${theme.text}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <path d="M48 50C38 42 25 40 11 43v29c14-4 27-3 37 5 10-8 23-9 37-5V43c-3-1-6-1-9-1M48 50c6-4 11-6 17-7M48 50v27"/>
                <path d="M17 49c9-2 17 0 24 4M17 56c9-2 17 0 24 4M55 58c3-2 6-3 9-4M55 65c7-4 15-5 24-3"/>
                <path d="M57 58C56 43 65 25 83 14c-2 18-10 34-23 39zM53 68l28-50M65 36l5 1M69 29l5 1"/>
            </g>
        </svg>`;
        icon.src = `data:image/svg+xml;base64,${btoa(iconSvg)}`;
        const eyebrow = document.createElement('p');
        eyebrow.className = 'story-closing-eyebrow';
        eyebrow.textContent = 'EVERYONE HAS A STORY';
        const heading = document.createElement('h1');
        heading.className = 'story-closing-heading';
        heading.textContent = 'Your story\nmatters, too.';
        const divider = document.createElement('div');
        divider.className = 'story-closing-divider';
        const description = document.createElement('p');
        description.className = 'story-closing-description';
        description.textContent = "Whenever you're ready, we're here to listen.";
        const callToAction = document.createElement('p');
        callToAction.className = 'story-closing-action';
        callToAction.textContent = 'SHARE YOUR STORY \u2192';
        const link = document.createElement('p');
        link.className = 'story-closing-link';
        link.textContent = 'Link in bio (infy-stories.github.io)';
        content.append(icon, eyebrow, heading, divider, description, callToAction, link);

        const footer = document.createElement('p');
        footer.className = 'story-closing-footer';
        footer.textContent = 'A SPACE FOR YOUR WORDS';
        body.append(content, footer);
        return slide;
    }

    function setAdminTitleScale() {
        adminTitleStage.style.transform = `scale(${adminTitleViewport.clientWidth / 360})`;
    }

    function updateAdminTitlePreview() {
        if (!adminEntry) return;
        const title = adminTitleInput.value.trim();
        adminTitleSlide = createTitleSlide({ theme: adminTitleTheme }, title);
        adminTitleStage.replaceChildren(adminTitleSlide);
        downloadAdminTitleButton.disabled = !title || !adminTitleInput.validity.valid || adminTitleRendering;
        adminTitleStatus.textContent = '';
        setAdminTitleScale();
    }

    if (adminEntry) {
        buildThemeOptions(document.getElementById('adminTitleThemes'), adminTitleTheme, theme => {
            adminTitleTheme = theme;
            updateAdminTitlePreview();
        });
        adminTitleInput.addEventListener('input', updateAdminTitlePreview);
        if ('ResizeObserver' in window) {
            new ResizeObserver(setAdminTitleScale).observe(adminTitleViewport);
        } else {
            window.addEventListener('resize', setAdminTitleScale);
        }
        document.getElementById('adminTitleForm').addEventListener('submit', async event => {
            event.preventDefault();
            if (adminTitleRendering || !adminTitleInput.value.trim() || !adminTitleInput.validity.valid) return;
            adminTitleRendering = true;
            downloadAdminTitleButton.disabled = true;
            adminTitleStatus.textContent = 'Rendering title card...';
            const exportSlide = adminTitleSlide.cloneNode(true);
            const now = new Date();
            const pad = value => String(value).padStart(2, '0');
            const timestamp = `${pad(now.getDate())}${pad(now.getMonth() + 1)}${String(now.getFullYear()).slice(-2)}_`
                + `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
            const filename = `title-${timestamp}.jpg`;
            measurementHost.appendChild(exportSlide);
            try {
                const image = await renderJpeg(exportSlide);
                const url = URL.createObjectURL(image);
                const link = document.createElement('a');
                link.href = url;
                link.download = filename;
                document.body.appendChild(link);
                link.click();
                link.remove();
                requestAnimationFrame(() => URL.revokeObjectURL(url));
                adminTitleStatus.textContent = '';
            } catch (error) {
                adminTitleStatus.textContent = 'Title image creation failed.';
            } finally {
                exportSlide.remove();
                adminTitleRendering = false;
                downloadAdminTitleButton.disabled = !adminTitleInput.value.trim() || !adminTitleInput.validity.valid;
            }
        });
        updateAdminTitlePreview();
    }

    function showTitlePreview() {
        if (!submittedStory?.selectedTitle) return;
        previewAnimation?.cancel();
        previewAnimation = null;
        if (!submittedStory.titleSlide) {
            submittedStory.titleSlide = createTitleSlide(submittedStory, submittedStory.selectedTitle);
        }
        previewStage.replaceChildren(submittedStory.titleSlide);
        previewNavigation.hidden = true;
        previewTabs.hidden = false;
        setButtonPressed(previewTabs, document.getElementById('previewTitle'));
        previewTabs.dataset.preview = 'title';
        setPreviewScale();
    }

    function buildTitleChoices(snapshot) {
        titleOptions.replaceChildren();
        snapshot.titles.forEach((title, index) => {
            const label = document.createElement('label');
            label.className = 'title-option';
            const radio = document.createElement('input');
            radio.type = 'radio';
            radio.name = 'suggested_title';
            radio.value = title;
            radio.id = `suggestedTitle${index}`;
            radio.addEventListener('change', () => {
                customTitleInput.value = '';
                customTitleCount.textContent = `0 / ${MAX_TITLE_LENGTH} characters`;
                snapshot.selectedTitle = title;
                snapshot.customTitle = false;
                snapshot.titleSlide = null;
                if (!snapshot.uploadAttempted) snapshot.uploadSlides = null;
                showTitlePreview();
                syncTitleStatus(snapshot);
            });
            const text = document.createElement('span');
            text.textContent = title;
            label.append(radio, text);
            titleOptions.appendChild(label);
        });
    }

    async function requestTitles(snapshot) {
        if (!snapshot?.generateTitles || snapshot.titlesLoading || snapshot.titles) return;
        snapshot.titlesLoading = true;
        snapshot.titleError = '';
        syncTitleStatus(snapshot);
        try {
            const result = await apiJson('generate-titles', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    story: snapshot.story,
                    submissionIntent: snapshot.storySent ? undefined : snapshot.intent,
                    submissionToken: snapshot.submissionToken || undefined,
                }),
            });
            if (!Array.isArray(result.titles) || result.titles.length !== 3
                    || new Set(result.titles).size !== 3
                    || result.titles.some(title => typeof title !== 'string' || !title.trim() || Array.from(title).length > 45)) {
                throw new Error('AI returned invalid title suggestions. Please try again later.');
            }
            if (snapshot !== submittedStory) return;
            snapshot.titles = result.titles;
            buildTitleChoices(snapshot);
        } catch (error) {
            snapshot.titleError = 'Title generation failed.';
        } finally {
            snapshot.titlesLoading = false;
            syncTitleStatus(snapshot);
        }
    }

    document.getElementById('previewStory').addEventListener('click', () => {
        previewNavigation.hidden = false;
        setButtonPressed(previewTabs, document.getElementById('previewStory'));
        previewTabs.dataset.preview = 'story';
        showSlide(activeSlide);
    });
    document.getElementById('previewTitle').addEventListener('click', showTitlePreview);
    customTitleInput.addEventListener('input', () => {
        const snapshot = submittedStory;
        if (!snapshot || snapshot.sending || snapshot.storySent || snapshot.uploadAttempted) return;
        const entered = customTitleInput.value;
        customTitleInput.value = entered.replace(/[^A-Za-z ]/g, '').slice(0, MAX_TITLE_LENGTH);
        const title = customTitleInput.value.replace(/ +/g, ' ').trim();
        customTitleCount.textContent = `${Array.from(customTitleInput.value).length} / ${MAX_TITLE_LENGTH} characters`;
        if (/[^A-Za-z ]/.test(entered)) {
            customTitleCount.textContent += ' Only English letters and spaces are allowed; other characters were removed.';
        }
        titleOptions.querySelectorAll('input').forEach(radio => { radio.checked = false; });
        snapshot.selectedTitle = title;
        snapshot.customTitle = Boolean(title);
        snapshot.titleSlide = null;
        snapshot.uploadSlides = null;
        if (title) {
            showTitlePreview();
        } else {
            previewTabs.hidden = true;
            previewNavigation.hidden = false;
            showSlide(activeSlide);
        }
        syncTitleStatus(snapshot);
    });
    retryTitles.addEventListener('click', () => {
        if (!submittedStory || submittedStory.titlesLoading || (submittedStory.titleRetries || 0) >= MAX_TITLE_RETRIES) return;
        submittedStory.titleRetries = (submittedStory.titleRetries || 0) + 1;
        void requestTitles(submittedStory);
    });
    titleForm.addEventListener('submit', async event => {
        event.preventDefault();
        const snapshot = submittedStory;
        if (snapshot?.customTitle && (!/^[A-Za-z ]+$/.test(snapshot.selectedTitle)
                || snapshot.selectedTitle.length > MAX_TITLE_LENGTH)) {
            customTitleCount.textContent = 'Use only English letters and spaces, up to 40 characters.';
            customTitleInput.focus();
            return;
        }
        if (!snapshot?.selectedTitle || Array.from(snapshot.selectedTitle).length > (snapshot.customTitle ? MAX_TITLE_LENGTH : 45)
                || snapshot.sending || snapshot.storySent || snapshot.preparationPending || snapshot.titlesLoading) return;
        snapshot.titleChosen = true;
        submitButton.disabled = false;
        await submitStory(event);
    });
    skipTitleButton.addEventListener('click', async event => {
        const snapshot = submittedStory;
        if (!snapshot || snapshot.sending || snapshot.storySent || snapshot.titlesLoading) return;
        snapshot.selectedTitle = '';
        snapshot.customTitle = false;
        customTitleInput.value = '';
        customTitleCount.textContent = `0 / ${MAX_TITLE_LENGTH} characters`;
        snapshot.titleSlide = null;
        if (!snapshot.uploadAttempted) snapshot.uploadSlides = null;
        snapshot.titleChosen = true;
        previewTabs.hidden = true;
        previewNavigation.hidden = false;
        showSlide(activeSlide);
        submitButton.disabled = false;
        await submitStory(event);
    });

    async function submitStory(event) {
        event.preventDefault();
        if (submitButton.disabled || submittedStory?.storySent || submittedStory?.sending) return;
        const story = storyForSubmission();
        const isAdmin = story.startsWith('$');
        if (!isAdmin && !submittedStory?.uploadAttempted && !checkSubmissionCooldown('story')) return;
        if (!story.replace(/^\$+/, '').trim() || (!isAdmin && Array.from(story).length > NORMAL_STORY_LIMIT)) {
            storyError.textContent = story ? 'Stories are limited to 2000 characters.' : 'Please enter your story.';
            storyInput.focus();
            return;
        }

        submitButton.disabled = true;
        submitButton.classList.add('btn-disabled');
        setSubmittingMessage('Preparing slides...');
        submitStatus.textContent = '';
        const ageGender = ageGenderInput.value.trim();
        if (!submittedStory || submittedStory.story !== story || submittedStory.ageGender !== ageGender) {
            submittedStory = { story, ageGender, theme: selectedTheme, timestamp: getFormattedTimestamp() };
            customTitleInput.value = '';
            customTitleCount.textContent = `0 / ${MAX_TITLE_LENGTH} characters`;
            titleOptions.replaceChildren();
        }
        const snapshot = submittedStory;
        snapshot.generateTitles = generateTitlesInput.checked;
        selectedTheme = snapshot.theme;
        syncPaletteSelection();
        applySlideColors();
        const formControls = [...form.querySelectorAll('input, textarea, button'), generateTitlesInput];
        formControls.forEach(control => { control.disabled = true; });
        setPaletteDisabled(true);
        slides[0].querySelector('.story-timestamp').textContent = snapshot.timestamp;
        try {
            if (snapshot.generateTitles && !snapshot.titleChosen) {
                snapshot.preparingTitles = true;
                snapshot.preparationPending = !snapshot.preparationAttempted;
                setSubmittingMessage('Preparing your story...');
                submitButton.setAttribute('aria-busy', 'true');
                titleSuggestions.hidden = true;
                skipTitleButton.disabled = true;
                const titleRequest = (async () => {
                    if (!snapshot.preparationAttempted) {
                        snapshot.preparationAttempted = true;
                        try {
                            const preparation = await apiJson('prepare-submission', {
                                method: 'POST', headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ story, age_gender: ageGender }),
                            }, 15000);
                            if (!preparation.submissionIntent) throw new Error('AI title preparation is unavailable.');
                            snapshot.intent = preparation.submissionIntent;
                        } catch (error) {
                            snapshot.titleError = 'Title generation failed.';
                        }
                    }
                    snapshot.preparationPending = false;
                    if (snapshot.intent) await requestTitles(snapshot);
                })();
                await new Promise(resolve => setTimeout(resolve, TITLE_TRANSITION_DELAY_MS));
                snapshot.preparingTitles = false;
                submitButton.removeAttribute('aria-busy');
                form.hidden = true;
                storyCompose.hidden = true;
                paletteSettings.hidden = true;
                submitControls.hidden = true;
                syncTitleStatus(snapshot);
                await titleRequest;
                syncTitleStatus(snapshot);
                submitButton.disabled = false;
                if (!titleSuggestions.hidden) revealPanel(titleSuggestions);
                return;
            }
            snapshot.sending = true;
            syncTitleStatus(snapshot);
            submitControls.hidden = false;
            if (!snapshot.uploadSlides) {
                snapshot.uploadSlides = snapshot.selectedTitle
                    ? [snapshot.titleSlide || createTitleSlide(snapshot, snapshot.selectedTitle), ...slides, createClosingSlide(snapshot.theme)]
                    : [...slides, createClosingSlide(snapshot.theme)];
            }
            const uploadSlides = snapshot.uploadSlides;
            const batchCount = createUploadBatches(uploadSlides.length);
            let uploadToken = '';
            for (let batchIndex = 0; batchIndex < batchCount; batchIndex++) {
                const start = batchIndex * SLIDES_PER_UPLOAD;
                const end = Math.min(start + SLIDES_PER_UPLOAD, uploadSlides.length);
                const data = new FormData();
                data.append('story', story);
                data.append('age_gender', ageGender);
                data.append('batch_index', String(batchIndex));
                data.append('batch_count', String(batchCount));
                if (uploadToken) data.append('upload_token', uploadToken);
                if (snapshot.intent) data.append('submission_intent', snapshot.intent);

                for (let index = start; index < end; index++) {
                    setSubmittingMessage(`Rendering image ${index + 1} of ${uploadSlides.length}...`);
                    const image = await renderJpeg(uploadSlides[index]);
                    const filename = index === uploadSlides.length - 1
                        ? 'closing-slide.jpg'
                        : snapshot.selectedTitle && index === 0
                            ? 'title-slide.jpg' : `slide-${index + 1 - (snapshot.selectedTitle ? 1 : 0)}.jpg`;
                    data.append('images', image, filename);
                }

                setSubmittingMessage('Submitting story...');
                await new Promise(resolve => requestAnimationFrame(resolve));
                snapshot.uploadAttempted = true;
                const result = await apiJson('postConfession', { method: 'POST', body: data });
                snapshot.completedBatches = (snapshot.completedBatches || 0) + 1;
                uploadToken = result.nextUploadToken || '';
                if (batchIndex < batchCount - 1 && !uploadToken) throw new Error('Story submission failed.');
                if (batchIndex === batchCount - 1) {
                    snapshot.submissionToken = result.submissionToken;
                    snapshot.warning = result.warning;
                }
                if (batchIndex < batchCount - 1) setSubmittingMessage('Preparing the next batch...');
            }

            form.hidden = true;
            storyCompose.hidden = true;
            paletteSettings.hidden = true;
            submitControls.hidden = true;
            document.querySelector('.new-story-heading').hidden = true;
            document.querySelector('.new-story-layout').hidden = true;
            document.getElementById('adminTitleTool').hidden = true;
            submissionSuccess.hidden = false;
            const submissionWarning = document.getElementById('submissionWarning');
            submissionWarning.textContent = snapshot.warning || '';
            submissionWarning.hidden = !snapshot.warning;
            snapshot.storySent = true;
            if (!isAdmin) markSubmissionSuccessful('story');
            snapshot.sending = false;
            syncTitleStatus(snapshot);
            document.getElementById('storyHomeControls').hidden = false;
            submitStatus.textContent = '';
            revealPanel(submissionSuccess);
        } catch (error) {
            if (error.reason === 'daily_submission_limit_reached') {
                window.location.href = '../../FormStatus.html';
                return;
            }
            snapshot.preparingTitles = false;
            snapshot.preparationPending = false;
            submitButton.removeAttribute('aria-busy');
            snapshot.sending = false;
            const uncertainDelivery = !snapshot.intent && snapshot.uploadAttempted
                && (snapshot.completedBatches || !error.httpStatus || error.httpStatus >= 500);
            submitStatus.textContent = error.message || 'Story submission failed.';
            submitButton.disabled = Boolean(uncertainDelivery);
            submitButton.classList.remove('btn-disabled');
            updateSubmitButtonLabel();
            storyCompose.hidden = false;
            form.hidden = false;
            paletteSettings.hidden = false;
            submitControls.hidden = false;
            formControls.forEach(control => { control.disabled = false; });
            setPaletteDisabled(false);
        }
    }

    generateTitlesInput.addEventListener('change', updateSubmitButtonLabel);
    form.addEventListener('submit', submitStory);

    updateSubmitButtonLabel();
    updateCharacterCount();
    void loadSpecialThemes();
})();
