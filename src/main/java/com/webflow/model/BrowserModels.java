package com.webflow.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.webflow.dsa.CustomStack;
import java.util.ArrayList;
import java.util.List;

public class BrowserModels {

    public static class TabData {
        public int id;
        public String url = "";
        public String title;
        public boolean isPrivate;

        @JsonIgnore
        public CustomStack<String> backStack = new CustomStack<>();

        @JsonIgnore
        public CustomStack<String> forwardStack = new CustomStack<>();

        public TabData(int id, boolean isPrivate) {
            this.id = id;
            this.isPrivate = isPrivate;
            this.title = isPrivate ? "Private Tab" : "New Tab";
        }

        public int getBackCount() {
            return backStack.size();
        }

        public int getForwardCount() {
            return forwardStack.size();
        }
    }

    public static class HistoryEntry {
        public int id;
        public String url;
        public String domain;
        public String timestamp;

        public HistoryEntry(int id, String url, String domain, String timestamp) {
            this.id = id;
            this.url = url;
            this.domain = domain;
            this.timestamp = timestamp;
        }
    }

    public static class Bookmark {
        public int id;
        public String title;
        public String url;
        public String folder;

        public Bookmark(int id, String title, String url, String folder) {
            this.id = id;
            this.title = title;
            this.url = url;
            this.folder = folder;
        }
    }

    public static class ClosedTab {
        public String url;
        public String title;
        public String closedAt;

        public ClosedTab(String url, String title, String closedAt) {
            this.url = url;
            this.title = title;
            this.closedAt = closedAt;
        }
    }

    public static class SessionData {
        public int id;
        public String name;
        public List<String> urls = new ArrayList<>();
        public int activeIndex;

        public SessionData(int id, String name, List<String> urls, int activeIndex) {
            this.id = id;
            this.name = name;
            this.urls = urls;
            this.activeIndex = activeIndex;
        }
    }

    public static class ActivityEvent {
        public int id;
        public String type;
        public String url;
        public String domain;
        public String timestamp;

        public ActivityEvent(int id, String type, String url, String domain, String timestamp) {
            this.id = id;
            this.type = type;
            this.url = url;
            this.domain = domain;
            this.timestamp = timestamp;
        }
    }
}