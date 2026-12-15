# Alarm Kirana

Aplikasi alarm berbasis web (HTML, CSS, dan Vanilla JavaScript) dengan fitur sapaan suara **Kirana** (menggunakan Web Speech API / Text-to-Speech), nada dering sintetis Web Audio API, jadwal berulang per hari, *snooze*, dan penyimpanan lokal menggunakan `localStorage`.

## Struktur Proyek

```text
alarm-kirana/
├── index.html
├── style.css
├── script.js
└── README.md
```

## Cara Menjalankan

1. Ekstrak file `.zip` ke folder lokal kamu.
2. Buka `index.html` langsung di browser, atau jalankan *local server* (misalnya VS Code Live Server).

## Cara Upload ke GitHub

1. Buat repositori baru di GitHub (misalnya bernama `alarm-kirana`).
2. Unggah isi folder `alarm-kirana/` ke repositori tersebut.
3. Opsional: aktifkan **GitHub Pages** pada pengaturan repositori (`Settings -> Pages`) untuk menjalankan aplikasi langsung lewat browser.

## Catatan Browser

- Fitur suara sapaan **Kirana** (`speechSynthesis` berbahasa Indonesia `id-ID`) dan suara nada alarm bergantung pada dukungan suara serta izin *autoplay audio* di masing-masing browser/perangkat.
- Biarkan tab browser tetap terbuka agar alarm dapat memicu notifikasi modal dan suara tepat waktu.
