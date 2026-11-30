package com.webflow.controller;

import com.webflow.service.BrowserEngineService;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
@RestController
@RequestMapping("/api")
@CrossOrigin(origins = "*")
public class BrowserController {


    private final BrowserEngineService engine;

    public BrowserController(BrowserEngineService engine) {
        this.engine = engine;
    }

    @GetMapping("/state")
    public Map<String, Object> getState() {
        return engine.getFullState();
    }

    @PostMapping("/tabs")
    public Map<String, Object> createTab(@RequestBody Map<String, Object> body) {
        String url = (String) body.getOrDefault("url", "");
        boolean isPrivate = Boolean.TRUE.equals(body.get("isPrivate"));
        engine.createTab(url, isPrivate, true);
        return engine.getFullState();
    }

    @PostMapping("/tabs/{id}/select")
    public Map<String, Object> selectTab(@PathVariable int id) {
        engine.selectTab(id);
        return engine.getFullState();
    }

    @PostMapping("/tabs/{id}/navigate")
    public Map<String, Object> navigateTab(@PathVariable int id, @RequestBody Map<String, String> body) {
        engine.navigateTab(id, body.get("url"), false);
        return engine.getFullState();
    }

    @DeleteMapping("/tabs/{id}")
    public Map<String, Object> closeTab(@PathVariable int id) {
        engine.closeTab(id);
        return engine.getFullState();
    }
    
    @DeleteMapping("/tabs")
    public Map<String, Object> closeAllTabs() {
        engine.closeAllTabs();
        return engine.getFullState();
    }
    @PostMapping("/tabs/back")
    public Map<String, Object> goBack() {
        engine.goBack();
        return engine.getFullState();
    }

    @PostMapping("/tabs/forward")
    public Map<String, Object> goForward() {
        engine.goForward();
        return engine.getFullState();
    }

    @PostMapping("/tabs/restore-closed")
    public Map<String, Object> restoreClosed() {
        engine.restoreLastClosed();
        return engine.getFullState();
    }

    @PostMapping("/bookmarks")
    public Map<String, Object> addBookmark(@RequestBody Map<String, String> body) {
        engine.addBookmark(body.get("title"), body.get("url"), body.get("folder"), true);
        return engine.getFullState();
    }

    @PutMapping("/bookmarks/{id}")
    public Map<String, Object> editBookmark(@PathVariable int id, @RequestBody Map<String, String> body) {
        engine.editBookmark(id, body.get("title"), body.get("url"));
        return engine.getFullState();
    }

    @DeleteMapping("/bookmarks/{id}")
    public Map<String, Object> deleteBookmark(@PathVariable int id) {
        engine.deleteBookmark(id);
        return engine.getFullState();
    }

    @DeleteMapping("/history/{id}")
    public Map<String, Object> deleteHistory(@PathVariable int id) {
        engine.deleteHistoryEntry(id);
        return engine.getFullState();
    }

    @DeleteMapping("/history")
    public Map<String, Object> clearHistory() {
        engine.clearAllHistory();
        return engine.getFullState();
    }

    @PostMapping("/sessions")
    public Map<String, Object> saveSession(@RequestBody Map<String, String> body) {
        engine.saveCurrentSession(body.get("name"));
        return engine.getFullState();
    }

    @PostMapping("/sessions/{id}/restore")
    public Map<String, Object> restoreSession(@PathVariable int id) {
        engine.restoreSession(id);
        return engine.getFullState();
    }

    @DeleteMapping("/sessions/{id}")
    public Map<String, Object> deleteSession(@PathVariable int id) {
        engine.deleteSession(id);
        return engine.getFullState();
    }

    @PostMapping("/settings/external")
    public Map<String, Object> setExternal(@RequestBody Map<String, Boolean> body) {
        engine.setOpenExternal(Boolean.TRUE.equals(body.get("openExternal")));
        return engine.getFullState();
    }

    @PostMapping("/reset")
    public Map<String, Object> resetAll() {
        engine.resetAll();
        return engine.getFullState();
    }
}