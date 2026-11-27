// ============================================================
// KONFIGURASI APLIKASI
// Ganti API_URL dengan URL Web App dari Google Apps Script
// (Deploy > New deployment > Web app > salin "Web app URL").
// Bentuknya: https://script.google.com/macros/s/XXXXXXXX/exec
//
// URL ini aman ditaruh di repo publik; data dilindungi oleh PIN
// yang hanya ada di dalam skrip Apps Script Anda.
// ============================================================

export const API_URL = "(https://script.google.com/macros/s/AKfycbxySQaie9dHdZNnSoqhD_yAATgKl5ccd_mXGTiSDWIe9-6hA-wOnGufeShXSKfDVP7E/exec)";

// Seberapa sering aplikasi menyegarkan data dari Google Sheets (milidetik)
export const POLL_INTERVAL_MS = 15000;
