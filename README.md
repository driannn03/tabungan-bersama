# Tabungan Bersama (Google Sheets + GitHub Pages)

Aplikasi pencatat keuangan grup. Data disimpan di **Google Sheets** milik Anda,
bukti transfer di **Google Drive**, dan tampilan web di-hosting gratis di **GitHub Pages**.

```
Browser (GitHub Pages)  --->  Google Apps Script (Web App)  --->  Google Sheets + Drive
   index.html, config.js         apps-script/Code.gs               Transaksi, Pengaturan, folder bukti
```

## Isi repo

| File | Fungsi |
|---|---|
| `index.html` | Aplikasi utama |
| `config.js` | Alamat API (URL Web App Apps Script) - **wajib diisi** |
| `apps-script/Code.gs` | Kode backend, ditempel ke Google Apps Script (bukan di-deploy ke GitHub) |
| `.github/workflows/deploy.yml` | Deploy otomatis ke GitHub Pages |

## Langkah 1 - Siapkan Google Sheet & backend

1. Buka <https://sheets.new> untuk membuat spreadsheet kosong, beri nama mis. "Database Tabungan".
2. Menu **Ekstensi (Extensions) > Apps Script**.
3. Hapus kode bawaan, tempel seluruh isi `apps-script/Code.gs`.
4. **Ganti `PIN`** di baris atas dengan PIN rahasia grup Anda. Simpan (ikon disket).
5. Pilih fungsi **`setup`** di dropdown atas > klik **Run**. Setujui izin akses
   (klik *Advanced > Go to ... (unsafe)* bila muncul peringatan; ini skrip milik Anda sendiri).
   Ini membuat sheet `Transaksi`, `Pengaturan`, dan folder Drive "Bukti Tabungan Bersama".
6. Klik **Deploy > New deployment** > ikon gear > **Web app**:
   - *Execute as*: **Me**
   - *Who has access*: **Anyone**
   
   Klik **Deploy**, lalu **salin Web app URL** (berakhiran `/exec`).

> Setiap kali Anda mengubah `Code.gs`, buat versi baru: **Deploy > Manage deployments > edit (pensil) > Version: New version > Deploy**. URL tetap sama.

## Langkah 2 - Isi config.js

Buka `config.js`, ganti `API_URL` dengan Web app URL tadi.

## Langkah 3 - Upload ke GitHub

```bash
git init
git add .
git commit -m "Tabungan Bersama"
git branch -M main
git remote add origin https://github.com/USERNAME/NAMA-REPO.git
git push -u origin main
```

## Langkah 4 - Aktifkan GitHub Pages

**Settings > Pages > Source: GitHub Actions.** Tunggu tab **Actions** berwarna hijau, lalu buka
`https://USERNAME.github.io/NAMA-REPO/`. Saat pertama dibuka, masukkan PIN yang Anda set di Code.gs.

## Struktur data di Sheet

**Sheet `Transaksi`** : `id | createdAt | type (in/out) | amount | person | category | desc | date | proofUrl`

**Sheet `Pengaturan`** : baris `groupName` dan `targetAmount`

Anda bebas membuka, memfilter, atau membuat grafik dari sheet ini langsung di Google Sheets.
Jangan mengubah nama sheet atau urutan kolom. Jangan menyisipkan baris kosong di tengah data.

## Catatan

- **Data diperbarui tiap 15 detik** (bukan instan). Ubah `POLL_INTERVAL_MS` di `config.js` bila perlu.
- **PIN** hanya ada di skrip Apps Script Anda (tidak di repo) dan disimpan di browser tiap anggota
  setelah diketik sekali. PIN bukan enkripsi tingkat bank; cukup untuk membatasi akses grup kecil.
- Bukti transfer disimpan di Drive dengan akses "siapa pun yang punya link" agar bisa tampil di aplikasi.
  Jika akun Google Workspace Anda memblokir berbagi publik, gunakan akun Gmail pribadi.
- Kuota Apps Script gratis lebih dari cukup untuk grup kecil.
- Menghapus transaksi juga memindahkan file buktinya ke Trash Drive.
