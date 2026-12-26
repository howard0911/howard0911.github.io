// Builds the "On this page" list from an article's visible h2 headings, highlights the section
// in view, and wires the optional Chinese/English language toggle (.lang-switch / .post-lang).
(() => {
    const MIN_HEADINGS = 3;
    const layout = document.querySelector('.post-layout');
    const tocList = document.getElementById('toc-list');
    const prose = layout?.querySelector('.prose') ?? null;
    if (layout === null || tocList === null || prose === null) {
        throw new Error('toc.js expects .post-layout, .prose, and #toc-list on the page');
    }

    /** @type {IntersectionObserver | null} */
    let activeObserver = null;

    /**
     * @param {string} prefix
     * @param {number} index
     * @returns {string}
     */
    const sectionId = (prefix, index) => `${prefix}section-${index + 1}`;

    /**
     * @param {string} text
     * @returns {string}
     */
    const collapseWhitespace = (text) => text.replace(/\s+/g, ' ').trim();

    /**
     * Rebuilds the TOC from the h2 headings inside scope and observes them for scroll highlight.
     * @param {Element} scope
     * @param {string} idPrefix
     * @returns {void}
     */
    const buildToc = (scope, idPrefix) => {
        if (activeObserver !== null) {
            activeObserver.disconnect();
            activeObserver = null;
        }
        tocList.replaceChildren();

        /** @type {HTMLHeadingElement[]} */
        const headings = Array.from(scope.querySelectorAll('h2'));
        if (headings.length < MIN_HEADINGS) {
            layout.classList.remove('has-toc');
            return;
        }

        /** @type {Map<string, HTMLAnchorElement>} */
        const linksById = new Map();
        headings.forEach((heading, index) => {
            if (heading.id === '') heading.id = sectionId(idPrefix, index);
            const link = document.createElement('a');
            link.href = `#${heading.id}`;
            link.textContent = collapseWhitespace(heading.textContent ?? '');
            const item = document.createElement('li');
            item.append(link);
            tocList.append(item);
            linksById.set(heading.id, link);
        });
        layout.classList.add('has-toc');

        /**
         * @param {string} activeId
         * @returns {void}
         */
        const setActive = (activeId) => {
            linksById.forEach((link, id) => {
                if (id === activeId) {
                    link.setAttribute('aria-current', 'true');
                } else {
                    link.removeAttribute('aria-current');
                }
            });
        };

        activeObserver = new IntersectionObserver((entries) => {
            entries.filter((entry) => entry.isIntersecting).forEach((entry) => setActive(entry.target.id));
        }, { rootMargin: '-80px 0px -70% 0px' });
        headings.forEach((heading) => activeObserver?.observe(heading));
    };

    /** @type {HTMLElement[]} */
    const panels = Array.from(prose.querySelectorAll('.post-lang[data-lang]'));
    /** @type {HTMLButtonElement[]} */
    const buttons = Array.from(prose.querySelectorAll('.lang-btn[data-lang-target]'));

    if (panels.length === 0 || buttons.length === 0) {
        buildToc(prose, '');
        return;
    }

    /** @type {Map<string, HTMLElement>} */
    const panelByLang = new Map();
    panels.forEach((panel) => {
        const lang = panel.dataset.lang ?? '';
        if (lang !== '') panelByLang.set(lang, panel);
    });

    /**
     * Switches the visible language panel, updates button state, and rebuilds the TOC.
     * @param {string} lang
     * @param {boolean} updateUrl
     * @returns {void}
     */
    const applyLanguage = (lang, updateUrl) => {
        const activePanel = panelByLang.get(lang);
        if (activePanel === undefined) return;

        panelByLang.forEach((panel, key) => {
            panel.hidden = key !== lang;
        });
        buttons.forEach((button) => {
            button.setAttribute('aria-pressed', String(button.dataset.langTarget === lang));
        });
        document.documentElement.lang = lang === 'en' ? 'en' : 'zh-Hant';
        activePanel.querySelectorAll('.reveal').forEach((el) => el.classList.add('is-in'));
        buildToc(activePanel, `${lang}-`);
        window.dispatchEvent(new Event('resize'));

        if (updateUrl && window.history && typeof window.history.replaceState === 'function') {
            const url = new URL(window.location.href);
            if (lang === 'en') {
                url.searchParams.set('lang', 'en');
            } else {
                url.searchParams.delete('lang');
            }
            window.history.replaceState(null, '', url.toString());
        }
    };

    buttons.forEach((button) => {
        button.addEventListener('click', () => {
            const targetLang = button.dataset.langTarget ?? '';
            if (targetLang !== '') applyLanguage(targetLang, true);
        });
    });

    const requestedLang = new URLSearchParams(window.location.search).get('lang');
    const initialLang = requestedLang !== null && panelByLang.has(requestedLang) ? requestedLang : 'zh';
    applyLanguage(initialLang, false);
})();
