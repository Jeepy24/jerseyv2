const db = require("../db");

let cache = {};
let cacheTime = 0;
const CACHE_TTL = 60000;

async function getSettings() {
  if (Date.now() - cacheTime < CACHE_TTL && Object.keys(cache).length > 0)
    return cache;
  const [rows] = await db.query("SELECT setting_key, setting_value FROM settings");
  cache = {};
  rows.forEach((r) => {
    cache[r.setting_key] = r.setting_value;
  });
  cacheTime = Date.now();
  return cache;
}

async function getSetting(key) {
  const s = await getSettings();
  return s[key] || null;
}

async function setSetting(key, value) {
  await db.query(
    "INSERT INTO settings (setting_key, setting_value) VALUES (?, ?) ON DUPLICATE KEY UPDATE setting_value = ?",
    [key, value, value]
  );
  cache[key] = value;
}

module.exports = { getSettings, getSetting, setSetting };
