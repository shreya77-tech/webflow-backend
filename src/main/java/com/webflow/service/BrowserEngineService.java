package com.webflow.service;

import com.webflow.dsa.CustomStack;
import com.webflow.dsa.DoublyLinkedList;
import com.webflow.dsa.SinglyLinkedList;
import com.webflow.model.BrowserModels.*;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.*;

@Service
public class BrowserEngineService {

    private final DoublyLinkedList<TabData> tabsList = new DoublyLinkedList<>();
    private final HashMap<Integer, DoublyLinkedList.Node<TabData>> tabsMap = new HashMap<>();
    private Integer activeTabId = null;
    private int nextTabId = 1;

    private final DoublyLinkedList<HistoryEntry> historyList = new DoublyLinkedList<>();
    private final HashMap<Integer, DoublyLinkedList.Node<HistoryEntry>> historyMap = new HashMap<>();
    private int nextVisitId = 1;

    private final HashMap<String, Integer> domainCounts = new HashMap<>();
    private final HashSet<String> uniqueDomains = new HashSet<>();

    private final HashMap<Integer, Bookmark> bookmarksMap = new HashMap<>();
    private final LinkedHashMap<String, SinglyLinkedList<Integer>> bookmarkFolders = new LinkedHashMap<>();
    private int nextBookmarkId = 1;

    private final CustomStack<ClosedTab> recentlyClosed = new CustomStack<>();

    private final HashMap<Integer, SessionData> sessionsMap = new HashMap<>();
    private int nextSessionId = 1;

    private final SinglyLinkedList<ActivityEvent> activityFeed = new SinglyLinkedList<>();
    private int nextActivityId = 1;

    private boolean openExternal = true;

    public BrowserEngineService() {
        seedDefaults();
    }

    private void seedDefaults() {
        addBookmark("Google", "https://google.com", "General", false);
        addBookmark("YouTube", "https://youtube.com", "Entertainment", false);
        addBookmark("Instagram", "https://instagram.com", "Social", false);
        addBookmark("GitHub", "https://github.com", "Development", false);
        createTab("", false, true);
    }

    private String normalizeUrl(String input) {
        if (input == null) return null;
        String val = input.trim();
        if (val.isEmpty()) return null;
        if (val.contains(" ") || (!val.contains(".") && !val.equals("localhost"))) {
            return "https://www.google.com/search?q=" + URLEncoder.encode(val, StandardCharsets.UTF_8);
        }
        if (!val.matches("(?i)^https?://.*")) {
            val = "https://" + val;
        }
        return val;
    }

    private String getDomain(String url) {
        try {
            String host = new URI(url).getHost();
            if (host == null) return url;
            return host.replaceFirst("^www\\.", "");
        } catch (Exception e) {
            return url;
        }
    }

    private void logActivity(String type, String url) {
        activityFeed.insertAtHead(new ActivityEvent(
                nextActivityId++, type, url, getDomain(url), Instant.now().toString()
        ));
    }

    public synchronized TabData createTab(String url, boolean isPrivate, boolean switchTo) {
        TabData tab = new TabData(nextTabId++, isPrivate);
        DoublyLinkedList.Node<TabData> node = tabsList.append(tab);
        tabsMap.put(tab.id, node);
        if (switchTo) activeTabId = tab.id;
        if (url != null && !url.isBlank()) {
            navigateTab(tab.id, url, false);
        }
        return tab;
    }

    public synchronized void selectTab(int tabId) {
        if (tabsMap.containsKey(tabId)) {
            activeTabId = tabId;
        }
    }

    public synchronized void navigateTab(int tabId, String rawInput, boolean isHistoryMove) {
        DoublyLinkedList.Node<TabData> node = tabsMap.get(tabId);
        if (node == null) return;
        String url = normalizeUrl(rawInput);
        if (url == null) return;

        TabData tab = node.data;
        if (!isHistoryMove) {
            if (!tab.url.isEmpty()) tab.backStack.push(tab.url);
            tab.forwardStack.clear();
        }
        tab.url = url;
        tab.title = getDomain(url);

        if (!tab.isPrivate) {
            HistoryEntry entry = new HistoryEntry(nextVisitId++, url, tab.title, Instant.now().toString());
            DoublyLinkedList.Node<HistoryEntry> hNode = historyList.append(entry);
            historyMap.put(entry.id, hNode);
            domainCounts.put(entry.domain, domainCounts.getOrDefault(entry.domain, 0) + 1);
            uniqueDomains.add(entry.domain);
            logActivity("Visited", url);
        }
    }

    public synchronized void goBack() {
        if (activeTabId == null) return;
        TabData tab = tabsMap.get(activeTabId).data;
        if (tab.backStack.isEmpty()) return;
        tab.forwardStack.push(tab.url);
        navigateTab(tab.id, tab.backStack.pop(), true);
    }

    public synchronized void goForward() {
        if (activeTabId == null) return;
        TabData tab = tabsMap.get(activeTabId).data;
        if (tab.forwardStack.isEmpty()) return;
        tab.backStack.push(tab.url);
        navigateTab(tab.id, tab.forwardStack.pop(), true);
    }

    public synchronized void closeTab(int tabId) {
        DoublyLinkedList.Node<TabData> node = tabsMap.get(tabId);
        if (node == null) return;
        TabData tab = node.data;

        if (!tab.isPrivate && !tab.url.isEmpty()) {
            recentlyClosed.push(new ClosedTab(tab.url, tab.title, Instant.now().toString()));
            logActivity("Closed", tab.url);
        }

        DoublyLinkedList.Node<TabData> fallback = node.prev != null ? node.prev : node.next;
        tabsList.removeNode(node);
        tabsMap.remove(tabId);

        if (Objects.equals(activeTabId, tabId)) {
            activeTabId = fallback != null ? fallback.data.id : null;
        }
    }
    public synchronized void closeAllTabs() {
        tabsList.clear();
        tabsMap.clear();
        activeTabId = null;
    }

    public synchronized void restoreLastClosed() {
        ClosedTab closed = recentlyClosed.pop();
        if (closed != null) {
            createTab(closed.url, false, true);
        }
    }

    public synchronized void addBookmark(String title, String rawUrl, String folder, boolean recordActivity) {
        String url = normalizeUrl(rawUrl);
        if (url == null) return;
        String cleanFolder = (folder == null || folder.isBlank()) ? "General" : folder.trim();
        String cleanTitle = (title == null || title.isBlank()) ? getDomain(url) : title.trim();

        Bookmark bm = new Bookmark(nextBookmarkId++, cleanTitle, url, cleanFolder);
        bookmarksMap.put(bm.id, bm);
        bookmarkFolders.computeIfAbsent(cleanFolder, k -> new SinglyLinkedList<>()).append(bm.id);

        if (recordActivity) {
            logActivity("Bookmarked", url);
        }
    }

    public synchronized void editBookmark(int id, String title, String rawUrl) {
        Bookmark bm = bookmarksMap.get(id);
        if (bm == null) return;
        String url = normalizeUrl(rawUrl);
        if (url != null) bm.url = url;
        if (title != null && !title.isBlank()) bm.title = title.trim();
    }

    public synchronized void deleteBookmark(int id) {
        Bookmark bm = bookmarksMap.remove(id);
        if (bm == null) return;
        SinglyLinkedList<Integer> list = bookmarkFolders.get(bm.folder);
        if (list != null) list.removeIf(bmId -> bmId == id);
    }

    public synchronized void deleteHistoryEntry(int visitId) {
        DoublyLinkedList.Node<HistoryEntry> node = historyMap.remove(visitId);
        if (node == null) return;
        historyList.removeNode(node);
        rebuildAnalytics();
    }

    public synchronized void clearAllHistory() {
        historyList.clear();
        historyMap.clear();
        domainCounts.clear();
        uniqueDomains.clear();
    }

    private void rebuildAnalytics() {
        domainCounts.clear();
        uniqueDomains.clear();
        for (HistoryEntry entry : historyList.toList()) {
            domainCounts.put(entry.domain, domainCounts.getOrDefault(entry.domain, 0) + 1);
            uniqueDomains.add(entry.domain);
        }
    }

    public synchronized void saveCurrentSession(String name) {
        List<TabData> normalTabs = new ArrayList<>();
        for (TabData t : tabsList.toList()) {
            if (!t.isPrivate && !t.url.isEmpty()) normalTabs.add(t);
        }
        if (normalTabs.isEmpty()) return;

        List<String> urls = new ArrayList<>();
        int activeIdx = 0;
        for (int i = 0; i < normalTabs.size(); i++) {
            urls.add(normalTabs.get(i).url);
            if (Objects.equals(normalTabs.get(i).id, activeTabId)) activeIdx = i;
        }
        String sessionName = (name == null || name.isBlank()) ? "My Session" : name.trim();
        SessionData session = new SessionData(nextSessionId++, sessionName, urls, activeIdx);
        sessionsMap.put(session.id, session);
    }

    public synchronized void restoreSession(int sessionId) {
        SessionData session = sessionsMap.get(sessionId);
        if (session == null) return;
        Integer restoredActive = null;
        for (int i = 0; i < session.urls.size(); i++) {
            TabData tab = createTab(session.urls.get(i), false, false);
            if (i == session.activeIndex) restoredActive = tab.id;
        }
        if (restoredActive != null) activeTabId = restoredActive;
    }

    public synchronized void deleteSession(int sessionId) {
        sessionsMap.remove(sessionId);
    }

    public synchronized void setOpenExternal(boolean openExternal) {
        this.openExternal = openExternal;
    }

    public synchronized void resetAll() {
        tabsList.clear();
        tabsMap.clear();
        historyList.clear();
        historyMap.clear();
        domainCounts.clear();
        uniqueDomains.clear();
        bookmarksMap.clear();
        bookmarkFolders.clear();
        recentlyClosed.clear();
        sessionsMap.clear();
        activityFeed.clear();
        activeTabId = null;
        nextTabId = 1;
        nextVisitId = 1;
        nextBookmarkId = 1;
        nextSessionId = 1;
        nextActivityId = 1;
        seedDefaults();
    }

    public synchronized Map<String, Object> getFullState() {
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("tabs", tabsList.toList());
        res.put("activeTabId", activeTabId);
        res.put("history", historyList.toList());
        res.put("bookmarks", new ArrayList<>(bookmarksMap.values()));

        Map<String, List<Integer>> folderMap = new LinkedHashMap<>();
        for (Map.Entry<String, SinglyLinkedList<Integer>> e : bookmarkFolders.entrySet()) {
            folderMap.put(e.getKey(), e.getValue().toList());
        }
        res.put("bookmarkFolders", folderMap);
        res.put("sessions", new ArrayList<>(sessionsMap.values()));
        res.put("recentlyClosed", recentlyClosed.toList());
        res.put("activity", activityFeed.toList());
        res.put("domainCounts", new HashMap<>(domainCounts));
        res.put("uniqueDomains", new ArrayList<>(uniqueDomains));
        res.put("openExternal", openExternal);
        return res;
    }
}