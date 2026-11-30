let state = {
    tabs: [],
    activeTabId: null,
    history: [],
    bookmarks: [],
    bookmarkFolders: {},
    sessions: [],
    recentlyClosed: [],
    activity: [],
    domainCounts: {},
    uniqueDomains: [],
    openExternal: true,
    currentView: "dashboardView"
};

const expandedHistoryGroups = new Set();

const API_BASE = "https://your-render-url.onrender.com"; // <-- Paste your Render URL here (no trailing slash)

async function api(path, method = "GET", body = null) {
    const opts = { method, headers: { "Content-Type": "application/json" } };
    if (body !== null) opts.body = JSON.stringify(body);
    const res = await fetch(`${API_BASE}${path}`, opts);
    const data = await res.json();
    state = { ...state, ...data };
    renderAll();
    return state;
}

function getActiveTab() {
    return state.tabs.find(t => t.id === state.activeTabId) || null;
}

function getDomain(url) {
    try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; }
}

function escapeHtml(str) {
    return String(str || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function categorizeDomain(domain, url = "") {
    const cleanDomain = (domain || getDomain(url)).toLowerCase();

    // 1. Prioritize bookmark folder if website is bookmarked
    const matchedBookmark = (state.bookmarks || []).find(b => {
        const bmDomain = getDomain(b.url).toLowerCase();
        return (url && b.url === url) || bmDomain === cleanDomain;
    });
    if (matchedBookmark && matchedBookmark.folder && matchedBookmark.folder.trim()) {
        return matchedBookmark.folder.trim();
    }

    // 2. Fallback category detection (includes Education)
    if (/coursera|udemy|khanacademy|edx|wikipedia|w3schools|scholar|mit\.edu|stanford|harvard|byjus|unacademy|duolingo|quizlet|brilliant|\.edu$/.test(cleanDomain)) {
        return "Education";
    }
    if (/github|stackoverflow|leetcode|geeksforgeeks|mdn|dev\.to|gitlab|codepen|npmjs/.test(cleanDomain)) {
        return "Development";
    }
    if (/youtube|netflix|twitch|spotify|hotstar|primevideo|disneyplus/.test(cleanDomain)) {
        return "Entertainment";
    }
    if (/instagram|twitter|x\.com|reddit|linkedin|facebook|whatsapp|discord/.test(cleanDomain)) {
        return "Social";
    }
    if (/google|bing|duckduckgo|yahoo|perplexity/.test(cleanDomain)) {
        return "Search & Docs";
    }
    return "General";
}

function formatDayGroup(iso) {
    const d = new Date(iso), today = new Date(), yest = new Date();
    yest.setDate(today.getDate() - 1);
    if (d.toDateString() === today.toDateString()) return "Today";
    if (d.toDateString() === yest.toDateString()) return "Yesterday";
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function formatTime(iso) {
    return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function switchView(viewId) {
    state.currentView = viewId;
    document.querySelectorAll(".view").forEach(v => v.classList.remove("active"));
    document.getElementById(viewId)?.classList.add("active");
    document.querySelectorAll(".nav-btn").forEach(btn => {
        btn.classList.toggle("active", btn.dataset.view === viewId);
    });
    renderAll();
}

async function navigateActiveTab(rawUrl) {
    if (!rawUrl || !rawUrl.trim()) return;
    const active = getActiveTab();
    if (!active) {
        await api("/api/tabs", "POST", { url: rawUrl, isPrivate: false });
    } else {
        await api(`/api/tabs/${active.id}/navigate`, "POST", { url: rawUrl });
    }
    const updated = getActiveTab();
    if (state.openExternal && updated && updated.url) {
        window.open(updated.url, "_blank", "noopener,noreferrer");
    }
}

function renderDashboard() {
    const hr = new Date().getHours();
    document.getElementById("greetingTitle").textContent =
        hr < 12 ? "Good morning!" : hr < 18 ? "Good afternoon!" : "Good evening!";

    const active = getActiveTab();
    document.getElementById("dashCurrentTabInfo").textContent =
        active ? `Active tab: ${active.title}${active.isPrivate ? " (Private)" : ""}` : "No active tab";

    const chipsEl = document.getElementById("recentChips");
    const recent = [], seen = new Set();
    for (let i = state.history.length - 1; i >= 0 && recent.length < 4; i--) {
        if (!seen.has(state.history[i].domain)) {
            seen.add(state.history[i].domain);
            recent.push(state.history[i]);
        }
    }
    chipsEl.innerHTML = `<span class="muted-small">Recently visited:</span>` +
        (recent.length ? recent.map(r => `<button class="chip" data-open-url="${escapeHtml(r.url)}">${escapeHtml(r.domain)}</button>`).join("") : `<span class="muted-small">None yet</span>`);

    const qaGrid = document.getElementById("quickAccessGrid");
    qaGrid.innerHTML = state.bookmarks.length
        ? state.bookmarks.map(b => `
            <button class="quick-card" data-open-url="${escapeHtml(b.url)}">
                <div class="site-badge">${escapeHtml(b.title.charAt(0).toUpperCase())}</div>
                <div><strong>${escapeHtml(b.title)}</strong><small>${escapeHtml(getDomain(b.url))}</small></div>
            </button>`).join("")
        : `<p class="empty-state">No bookmarks yet.</p>`;

    document.getElementById("statTotalVisits").textContent = state.history.length;
    document.getElementById("statUniqueDomains").textContent = state.uniqueDomains.length;
    document.getElementById("statTotalBookmarks").textContent = state.bookmarks.length;

    const feedEl = document.getElementById("recentActivityFeed");
    const acts = state.activity.slice(0, 8);
    if (!acts.length) {
        feedEl.innerHTML = `<p class="empty-state">No recent activity yet.</p>`;
    } else {
        const grouped = {};
        acts.forEach(a => (grouped[formatDayGroup(a.timestamp)] ||= []).push(a));
        feedEl.innerHTML = Object.entries(grouped).map(([day, items]) => `
            <div class="day-label">${day}</div>
            ${items.map(a => `
                <div class="list-row">
                    <div class="list-row-left">
                        <span class="activity-tag ${escapeHtml(a.type)}">${escapeHtml(a.type)}</span>
                        <a href="${escapeHtml(a.url)}" class="history-link" data-open-url="${escapeHtml(a.url)}"><strong>${escapeHtml(a.domain)}</strong></a>
                    </div>
                    <span class="muted-small">${formatTime(a.timestamp)}</span>
                </div>`).join("")}`).join("");
    }
}

function renderBrowserView() {
    document.getElementById("tabCountBadge").textContent = state.tabs.length;
    document.getElementById("browserTabStrip").innerHTML = state.tabs.map(t => `
        <div class="tab-pill ${t.id === state.activeTabId ? "active" : ""} ${t.isPrivate ? "private" : ""}" data-select-tab="${t.id}">
            <span>${t.isPrivate ? "🕵 " : ""}${escapeHtml(t.title)}</span>
            <button class="tab-close" data-close-tab="${t.id}">×</button>
        </div>`).join("");

    const active = getActiveTab();
    if (!active) return;
    document.getElementById("browserUrlInput").value = active.url;
    document.getElementById("backBtn").disabled = active.backCount === 0;
    document.getElementById("forwardBtn").disabled = active.forwardCount === 0;
    document.getElementById("privateIndicator").classList.toggle("hidden", !active.isPrivate);

    const vp = document.getElementById("browserViewport");
    vp.innerHTML = !active.url
        ? `<div class="viewport-empty"><h3>${active.isPrivate ? "Private Browsing Tab" : "New Tab"}</h3><p>Enter a URL above to simulate navigation.</p></div>`
        : `<div class="viewport-page">
            <p class="eyebrow">${active.isPrivate ? "PRIVATE SESSION • NOT RECORDED" : "SIMULATED PAGE VIEW (JAVA BACKEND)"}</p>
            <h2>${escapeHtml(active.title)}</h2>
            <p class="muted-small">${escapeHtml(active.url)}</p>
            <div class="viewport-meta">
                <span class="chip">Back stack: ${active.backCount}</span>
                <span class="chip">Forward stack: ${active.forwardCount}</span>
                <span class="chip">Category: ${escapeHtml(categorizeDomain(active.title, active.url))}</span>
            </div>
            <button class="btn-secondary btn-sm" onclick="window.open('${escapeHtml(active.url)}', '_blank', 'noopener,noreferrer')">Open Live Site ↗</button>
        </div>`;
}

function renderTabsAndSessions() {
    document.getElementById("openTabsGrid").innerHTML = state.tabs.map(t => `
        <div class="item-card">
            <strong>${t.isPrivate ? "🕵 " : ""}${escapeHtml(t.title)}</strong>
            <small class="muted-small">${escapeHtml(t.url || "Blank tab")}</small>
            <div class="item-card-actions">
                <button class="btn-secondary btn-sm" data-focus-tab="${t.id}">Switch To</button>
                <button class="btn-danger btn-sm" data-close-tab="${t.id}">Close</button>
            </div>
        </div>`).join("");

    document.getElementById("savedSessionsGrid").innerHTML = state.sessions.length
        ? state.sessions.map(s => `
            <div class="item-card">
                <strong>${escapeHtml(s.name)}</strong>
                <small class="muted-small">${s.urls.length} tabs • ${escapeHtml(s.urls.map(getDomain).join(" · "))}</small>
                <div class="item-card-actions">
                    <button class="btn-primary btn-sm" data-restore-session="${s.id}">Restore session →</button>
                    <button class="btn-danger btn-sm" data-delete-session="${s.id}">Delete</button>
                </div>
            </div>`).join("")
        : `<p class="empty-state">No saved sessions yet.</p>`;
}

function renderBookmarks() {
    const search = (document.getElementById("bmSearchInput").value || "").toLowerCase();
    const folderSelect = document.getElementById("bmFolderFilter");
    const selectedFolder = folderSelect.value;
    const folders = Object.keys(state.bookmarkFolders);
    const bmById = new Map(state.bookmarks.map(b => [b.id, b]));

    folderSelect.innerHTML = `<option value="ALL">All Folders</option>` +
        folders.map(f => `<option value="${escapeHtml(f)}" ${f === selectedFolder ? "selected" : ""}>${escapeHtml(f)}</option>`).join("");

    const blocks = folders
        .filter(f => selectedFolder === "ALL" || f === selectedFolder)
        .map(folder => {
            const items = (state.bookmarkFolders[folder] || [])
                .map(id => bmById.get(id))
                .filter(b => b && (b.title.toLowerCase().includes(search) || b.url.toLowerCase().includes(search)));
            if (!items.length) return "";
            return `<div class="section-block"><div class="day-label">${escapeHtml(folder)} (${items.length})</div><div class="grid-cards">
                ${items.map(b => `<div class="item-card"><strong>${escapeHtml(b.title)}</strong><small class="muted-small">${escapeHtml(getDomain(b.url))}</small>
                    <div class="item-card-actions">
                        <button class="btn-primary btn-sm" data-open-url="${escapeHtml(b.url)}">Open</button>
                        <button class="btn-secondary btn-sm" data-edit-bm="${b.id}">Edit</button>
                        <button class="btn-danger btn-sm" data-del-bm="${b.id}">Delete</button>
                    </div></div>`).join("")}
            </div></div>`;
        }).join("");

    document.getElementById("bookmarksContainer").innerHTML = blocks || `<p class="empty-state">No matching bookmarks found.</p>`;
}

function getSearchQuery(url) {
    try {
        const u = new URL(url);
        const host = u.hostname.replace(/^www\./, "").toLowerCase();
        if ((host.startsWith("google.") || host === "bing.com" || host === "duckduckgo.com") && u.searchParams.get("q")) {
            return u.searchParams.get("q").trim();
        }
    } catch {}
    return null;
}

function renderHistory() {
    const q = (document.getElementById("historySearchInput").value || "").toLowerCase().trim();
    const dateFilter = document.getElementById("historyDateFilter").value;
    const catSelect = document.getElementById("historyCategoryFilter");
    const selectedCategory = catSelect ? catSelect.value : "ALL";

    // Build dynamic category list (defaults + bookmark folders + history categories)
    const categorySet = new Set([
        "Education",
        "Development",
        "Entertainment",
        "Social",
        "Search & Docs",
        "General",
        ...Object.keys(state.bookmarkFolders || {})
    ]);
    state.history.forEach(h => categorySet.add(categorizeDomain(h.domain, h.url)));

    if (catSelect) {
        const sortedCats = [...categorySet].sort();
        catSelect.innerHTML = `<option value="ALL">All Categories</option>` +
            sortedCats.map(c => `<option value="${escapeHtml(c)}" ${c === selectedCategory ? "selected" : ""}>${escapeHtml(c)}</option>`).join("");
    }

    const filtered = [...state.history].reverse().filter(v => {
        const category = categorizeDomain(v.domain, v.url);
        const searchQuery = (getSearchQuery(v.url) || "").toLowerCase();
        const matchesQuery = !q ||
            v.url.toLowerCase().includes(q) ||
            v.domain.toLowerCase().includes(q) ||
            searchQuery.includes(q) ||
            category.toLowerCase().includes(q);
        const matchesCategory = selectedCategory === "ALL" || category === selectedCategory;
        const matchesDate = !dateFilter || v.timestamp.slice(0, 10) === dateFilter;
        return matchesQuery && matchesCategory && matchesDate;
    });

    const container = document.getElementById("historyContainer");
    if (!filtered.length) {
        container.innerHTML = `<div class="card-surface"><p class="empty-state">No browsing history found.</p></div>`;
        return;
    }

    // Group by Day
    const groupedByDay = {};
    filtered.forEach(v => (groupedByDay[formatDayGroup(v.timestamp)] ||= []).push(v));

    container.innerHTML = Object.entries(groupedByDay).map(([day, items]) => {
        // Group consecutive visits to the same domain within the same day
        const runs = [];
        items.forEach(item => {
            const lastRun = runs[runs.length - 1];
            if (lastRun && lastRun.domain === item.domain) {
                lastRun.visits.push(item);
            } else {
                runs.push({
                    domain: item.domain,
                    category: categorizeDomain(item.domain, item.url),
                    visits: [item]
                });
            }
        });

        const rowsHtml = runs.map((run, idx) => {
            // Single visit
            if (run.visits.length === 1) {
                const v = run.visits[0];
                const searchQuery = getSearchQuery(v.url);
                const displayTitle = searchQuery
                    ? `🔍 "${searchQuery}"`
                    : v.domain;

                return `
                <div class="list-row">
                    <div class="list-row-left">
                        <span class="muted-small">${formatTime(v.timestamp)}</span>
                        <div>
                            <div class="history-meta-row">
                                <a href="${escapeHtml(v.url)}" class="history-link" data-open-url="${escapeHtml(v.url)}"><strong>${escapeHtml(displayTitle)}</strong></a>
                                ${searchQuery ? `<span class="muted-small">(${escapeHtml(v.domain)})</span>` : ""}
                                <span class="category-badge">${escapeHtml(run.category)}</span>
                            </div>
                            <a href="${escapeHtml(v.url)}" class="history-url-link" data-open-url="${escapeHtml(v.url)}">${escapeHtml(v.url)}</a>
                        </div>
                    </div>
                    <button class="btn-danger btn-sm" data-del-visit="${v.id}">×</button>
                </div>`;
            }

            // Multiple consecutive visits: collapsible dropdown group
            const groupKey = `${day}-${idx}-${run.visits[0].id}`;
            const isOpen = expandedHistoryGroups.has(groupKey);
            const latest = run.visits[0];
            const oldest = run.visits[run.visits.length - 1];
            const latestTime = formatTime(latest.timestamp);
            const oldestTime = formatTime(oldest.timestamp);
            const timeLabel = latestTime === oldestTime ? latestTime : `${oldestTime} – ${latestTime}`;

            // Collect unique search queries in this consecutive group for the subtitle preview
            const uniqueQueries = [...new Set(run.visits.map(v => getSearchQuery(v.url)).filter(Boolean))];
            const subtitleText = uniqueQueries.length
                ? `Searched: ${uniqueQueries.slice(0, 3).map(t => `"${t}"`).join(", ")}${uniqueQueries.length > 3 ? ` +${uniqueQueries.length - 3} more` : ""}`
                : `Visited ${run.visits.length} times consecutively`;

            return `
            <div class="history-group ${isOpen ? "open" : ""}" data-group-key="${escapeHtml(groupKey)}">
                <div class="history-group-header">
                    <div class="list-row-left">
                        <span class="muted-small">${timeLabel}</span>
                        <div>
                            <div class="history-meta-row">
                                <a href="${escapeHtml(latest.url)}" class="history-link" data-open-url="${escapeHtml(latest.url)}"><strong>${escapeHtml(run.domain)}</strong></a>
                                <span class="visit-count-badge">${run.visits.length} visits</span>
                                <span class="category-badge">${escapeHtml(run.category)}</span>
                            </div>
                            <span class="muted-small">${escapeHtml(subtitleText)}</span>
                        </div>
                    </div>
                    <button class="group-toggle-btn" data-toggle-group="${escapeHtml(groupKey)}">
                        <span class="group-chevron">▼</span>
                        <span>${isOpen ? "Hide" : "Show"} visits</span>
                    </button>
                </div>
                <div class="history-group-items">
                    ${run.visits.map(v => {
                        const searchQuery = getSearchQuery(v.url);
                        return `
                        <div class="list-row">
                            <div class="list-row-left">
                                <span class="muted-small">${formatTime(v.timestamp)}</span>
                                <div>
                                    ${searchQuery ? `<a href="${escapeHtml(v.url)}" class="history-link" data-open-url="${escapeHtml(v.url)}"><strong>🔍 "${escapeHtml(searchQuery)}"</strong></a>` : ""}
                                    <a href="${escapeHtml(v.url)}" class="history-url-link" data-open-url="${escapeHtml(v.url)}">${escapeHtml(v.url)}</a>
                                </div>
                            </div>
                            <button class="btn-danger btn-sm" data-del-visit="${v.id}">×</button>
                        </div>`;
                    }).join("")}
                </div>
            </div>`;
        }).join("");

        return `<div class="card-surface" style="margin-bottom:16px;"><div class="day-label">${day}</div>${rowsHtml}</div>`;
    }).join("");
}

function renderAnalyticsAndMostVisited() {
    const sorted = Object.entries(state.domainCounts).sort((a, b) => b[1] - a[1]);
    document.getElementById("anTotalVisits").textContent = state.history.length;
    document.getElementById("anUniqueDomains").textContent = state.uniqueDomains.length;
    document.getElementById("anTopDomain").textContent = sorted[0] ? sorted[0][0] : "—";

    const days = [];
    for (let i = 6; i >= 0; i--) {
        const d = new Date(); d.setDate(d.getDate() - i);
        const key = d.toISOString().slice(0, 10);
        days.push({ label: d.toLocaleDateString(undefined, { weekday: "short" }), count: state.history.filter(h => h.timestamp.slice(0, 10) === key).length });
    }
    const maxDay = Math.max(1, ...days.map(d => d.count));
    document.getElementById("weeklyChart").innerHTML = days.map(d => `
        <div class="bar-col"><span class="muted-small">${d.count}</span>
        <div class="bar-fill" style="height:${Math.max(4, (d.count / maxDay) * 110)}px"></div>
        <span class="muted-small">${d.label}</span></div>`).join("");

    const maxDom = sorted[0] ? sorted[0][1] : 1;
    document.getElementById("topDomainsChart").innerHTML = sorted.length
        ? sorted.slice(0, 5).map(([dom, cnt]) => `<div class="ranked-row"><div class="ranked-row-head"><span>${escapeHtml(dom)}</span><span class="muted-small">${cnt} visits</span></div>
            <div class="progress-track"><div class="progress-fill" style="width:${(cnt / maxDom) * 100}%"></div></div></div>`).join("")
        : `<p class="empty-state">No visits yet.</p>`;

    const catMap = {};
    state.history.forEach(h => { const c = categorizeDomain(h.domain, h.url); catMap[c] = (catMap[c] || 0) + 1; });
    const sortedCats = Object.entries(catMap).sort((a, b) => b[1] - a[1]);
    const maxCat = sortedCats[0] ? sortedCats[0][1] : 1;
    document.getElementById("categoriesChart").innerHTML = sortedCats.length
        ? sortedCats.map(([cat, cnt]) => `<div class="ranked-row"><div class="ranked-row-head"><span>${escapeHtml(cat)}</span><span class="muted-small">${cnt}</span></div>
            <div class="progress-track"><div class="progress-fill" style="width:${(cnt / maxCat) * 100}%"></div></div></div>`).join("")
        : `<p class="empty-state">No category data yet.</p>`;

    const buckets = { Morning: 0, Afternoon: 0, Evening: 0, Night: 0 };
    state.history.forEach(h => {
        const hr = new Date(h.timestamp).getHours();
        if (hr >= 5 && hr < 12) buckets.Morning++;
        else if (hr >= 12 && hr < 17) buckets.Afternoon++;
        else if (hr >= 17 && hr < 22) buckets.Evening++;
        else buckets.Night++;
    });
    const maxB = Math.max(1, ...Object.values(buckets));
    document.getElementById("dailyActivityChart").innerHTML = Object.entries(buckets).map(([k, v]) => `
        <div class="ranked-row"><div class="ranked-row-head"><span>${k}</span><span class="muted-small">${v} visits</span></div>
        <div class="progress-track"><div class="progress-fill" style="width:${(v / maxB) * 100}%"></div></div></div>`).join("");

    document.getElementById("mostVisitedGrid").innerHTML = sorted.length
        ? sorted.map(([dom, cnt], idx) => `<div class="item-card"><strong>#${idx + 1} ${escapeHtml(dom)}</strong>
            <small class="muted-small">${cnt} total visits • ${escapeHtml(categorizeDomain(dom))}</small>
            <div class="item-card-actions"><button class="btn-primary btn-sm" data-open-url="https://${escapeHtml(dom)}">Visit ↗</button></div></div>`).join("")
        : `<p class="empty-state">No website visits recorded yet.</p>`;
}

function renderRecentlyClosed() {
    const items = [...state.recentlyClosed].reverse();
    document.getElementById("recentlyClosedList").innerHTML = items.length
        ? items.map(i => `<div class="list-row"><div class="list-row-left">
            <a href="${escapeHtml(i.url)}" class="history-link" data-open-url="${escapeHtml(i.url)}"><strong>${escapeHtml(i.title)}</strong></a>
            <a href="${escapeHtml(i.url)}" class="history-url-link" data-open-url="${escapeHtml(i.url)}">${escapeHtml(i.url)}</a>
        </div><span class="muted-small">Closed at ${formatTime(i.closedAt)}</span></div>`).join("")
        : `<p class="empty-state">No recently closed websites.</p>`;
}

function renderAll() {
    renderDashboard();
    renderBrowserView();
    renderTabsAndSessions();
    renderBookmarks();
    renderHistory();
    renderAnalyticsAndMostVisited();
    renderRecentlyClosed();
    document.getElementById("openExternalToggle").checked = state.openExternal;
}

document.querySelectorAll(".nav-btn").forEach(btn => btn.addEventListener("click", () => switchView(btn.dataset.view)));

document.addEventListener("click", async e => {
    const toggleGroup = e.target.closest("[data-toggle-group]");
    if (toggleGroup) {
        const key = toggleGroup.dataset.toggleGroup;
        if (expandedHistoryGroups.has(key)) {
            expandedHistoryGroups.delete(key);
        } else {
            expandedHistoryGroups.add(key);
        }
        renderHistory();
        return;
    }

    const jump = e.target.closest("[data-jump]");
    if (jump) return switchView(jump.dataset.jump);

    const openUrl = e.target.closest("[data-open-url]");
    if (openUrl) {
        e.preventDefault();
        await navigateActiveTab(openUrl.dataset.openUrl);
        return switchView("browseView");
    }

    const closeBtn = e.target.closest("[data-close-tab]");
    if (closeBtn) {
        e.stopPropagation();
        await api(`/api/tabs/${closeBtn.dataset.closeTab}`, "DELETE");
        if (state.tabs.length === 0) {
            switchView("dashboardView");
        }
        return;
    }

    const selectTab = e.target.closest("[data-select-tab]");
    if (selectTab) return api(`/api/tabs/${selectTab.dataset.selectTab}/select`, "POST");

    const focusTab = e.target.closest("[data-focus-tab]");
    if (focusTab) { await api(`/api/tabs/${focusTab.dataset.focusTab}/select`, "POST"); return switchView("browseView"); }

    const restoreSess = e.target.closest("[data-restore-session]");
    if (restoreSess) { await api(`/api/sessions/${restoreSess.dataset.restoreSession}/restore`, "POST"); return switchView("browseView"); }

    const delSess = e.target.closest("[data-delete-session]");
    if (delSess) return api(`/api/sessions/${delSess.dataset.deleteSession}`, "DELETE");

    const editBm = e.target.closest("[data-edit-bm]");
    if (editBm) {
        const bm = state.bookmarks.find(b => b.id === Number(editBm.dataset.editBm));
        if (!bm) return;
        const title = prompt("Edit bookmark name:", bm.title);
        if (title === null) return;
        const url = prompt("Edit bookmark URL:", bm.url);
        if (url === null) return;
        return api(`/api/bookmarks/${bm.id}`, "PUT", { title, url });
    }

    const delBm = e.target.closest("[data-del-bm]");
    if (delBm) return api(`/api/bookmarks/${delBm.dataset.delBm}`, "DELETE");

    const delVisit = e.target.closest("[data-del-visit]");
    if (delVisit) return api(`/api/history/${delVisit.dataset.delVisit}`, "DELETE");
});

document.getElementById("dashVisitBtn").addEventListener("click", async () => {
    const input = document.getElementById("dashUrlInput");
    if (!input.value.trim()) return;
    await navigateActiveTab(input.value);
    input.value = "";
    switchView("browseView");
});
document.getElementById("dashUrlInput").addEventListener("keydown", e => { if (e.key === "Enter") document.getElementById("dashVisitBtn").click(); });

document.getElementById("browserGoBtn").addEventListener("click", () => navigateActiveTab(document.getElementById("browserUrlInput").value));
document.getElementById("browserUrlInput").addEventListener("keydown", e => { if (e.key === "Enter") document.getElementById("browserGoBtn").click(); });
document.getElementById("backBtn").addEventListener("click", () => api("/api/tabs/back", "POST"));
document.getElementById("forwardBtn").addEventListener("click", () => api("/api/tabs/forward", "POST"));
document.getElementById("reloadBtn").addEventListener("click", () => api("/api/state"));
document.getElementById("bookmarkCurrentBtn").addEventListener("click", () => {
    const active = getActiveTab();
    const vp = document.getElementById("browserViewport");
    if (!active) {
        document.getElementById("browserUrlInput").value = "";
        document.getElementById("backBtn").disabled = true;
        document.getElementById("forwardBtn").disabled = true;
        document.getElementById("privateIndicator").classList.add("hidden");
        vp.innerHTML = `<div class="viewport-empty"><h3>No Active Tabs</h3><p>Click "+ New Tab" or enter a URL above to start browsing.</p></div>`;
        return;
    }
    api("/api/bookmarks", "POST", { title: active.title, url: active.url, folder: "General" });
});

document.getElementById("newNormalTabBtn").addEventListener("click", () => api("/api/tabs", "POST", { url: "", isPrivate: false }));
document.getElementById("tabsNewBtn").addEventListener("click", async () => { await api("/api/tabs", "POST", { url: "", isPrivate: false }); switchView("browseView"); });
document.getElementById("newPrivateTabBtn").addEventListener("click", () => api("/api/tabs", "POST", { url: "", isPrivate: true }));
document.getElementById("newPrivateTabDashBtn").addEventListener("click", async () => { await api("/api/tabs", "POST", { url: "", isPrivate: true }); switchView("browseView"); });
document.getElementById("saveSessionBtn").addEventListener("click", () => {
    const name = prompt("Session name (e.g. DSA Preparation):", "My Session");
    if (name) api("/api/sessions", "POST", { name });
});
document.getElementById("restoreLastClosedBtn").addEventListener("click", async () => { await api("/api/tabs/restore-closed", "POST"); switchView("browseView"); });

document.getElementById("addBookmarkBtn").addEventListener("click", async () => {
    const t = document.getElementById("bmTitleInput"), u = document.getElementById("bmUrlInput"), f = document.getElementById("bmFolderInput");
    await api("/api/bookmarks", "POST", { title: t.value, url: u.value, folder: f.value });
    t.value = ""; u.value = "";
});
document.getElementById("bmSearchInput").addEventListener("input", renderBookmarks);
document.getElementById("bmFolderFilter").addEventListener("change", renderBookmarks);

document.getElementById("historySearchInput").addEventListener("input", renderHistory);
document.getElementById("historyCategoryFilter").addEventListener("change", renderHistory);
document.getElementById("historyDateFilter").addEventListener("change", renderHistory);
document.getElementById("resetHistoryFilterBtn").addEventListener("click", () => {
    document.getElementById("historySearchInput").value = "";
    document.getElementById("historyCategoryFilter").value = "ALL";
    document.getElementById("historyDateFilter").value = "";
    renderHistory();
});
document.getElementById("clearHistoryBtn").addEventListener("click", () => {
    if (confirm("Clear all browsing history?")) {
        expandedHistoryGroups.clear();
        api("/api/history", "DELETE");
    }
});

document.getElementById("openExternalToggle").addEventListener("change", e => api("/api/settings/external", "POST", { openExternal: e.target.checked }));
document.getElementById("resetAllDataBtn").addEventListener("click", () => {
    if (confirm("Reset all WebFlow data?")) {
        expandedHistoryGroups.clear();
        api("/api/reset", "POST");
    }
});

async function closeAllTabs() {
    if (state.tabs.length === 0) return;

    const confirmed = confirm(
        `Close all ${state.tabs.length} open tab(s)? This will also close the browser window.`
    );
    if (!confirmed) return;

    await api("/api/tabs", "DELETE");
    switchView("dashboardView");
}

document.getElementById("browseCloseAllBtn").addEventListener("click", closeAllTabs);
document.getElementById("tabsCloseAllBtn").addEventListener("click", closeAllTabs);
api("/api/state");