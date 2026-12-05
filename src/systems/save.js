const SAVE_KEY = 'hush_the_listener_save_v1';
const SETTINGS_KEY = 'hush_the_listener_settings_v1';
export const SaveSystem = {
  read() { try { return JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch { return null; } },
  write(data) { try { localStorage.setItem(SAVE_KEY, JSON.stringify({...data, savedAt: new Date().toISOString()})); return true; } catch { return false; } },
  clear() { try { localStorage.removeItem(SAVE_KEY); } catch {} },
  settings() { try { return JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}'); } catch { return {}; } },
  writeSettings(data) { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(data)); } catch {} }
};