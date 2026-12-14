# Spesifikasi Revisi UI, Sinkronisasi Admin, dan Penguatan API

## Aturan Umum
- Dilarang memakai tanda strip panjang (em-dash atau en-dash) di teks UI, label, komentar, maupun dokumen.
- Semua tombol sentuh utama di tablet dan HP minimal tinggi 44px (48px untuk kartu promo).

## 1. Halaman Login (`frontend/app/login/page.js`)
- Panel kiri memakai warna cokelat solid rata (`#3B2314`) tanpa kotak dalam dan tanpa efek blur/radial glow.
- Perbesar logo `welasih` secara proporsional di tengah panel kiri.
- Hapus badge status `Terminal POS Welasih Siap` di atas judul `Selamat Datang`.

## 2. Sidebar & Profil (Kasir dan Admin)
- Hapus tombol logout terpisah di kiri bawah sidebar.
- Pasang `frontend/components/AccountProfilePopover.js` pada avatar profil di sidebar Kasir maupun Admin agar tombol `Keluar Akun` berada di dalam popover profil bersama nama, peran, dan status shift.

## 3. Halaman Kasir (`frontend/app/kasir/page.js`)
- Hapus tombol filter `Semua Stok`; menu dengan stok habis tetap terlihat redup dan tidak bisa ditambahkan.
- Hapus semua badge pojok kiri atas foto produk (`Best Seller`, `Signature`, `Refreshing`, `Double Ristretto`, `Dual Shot`, `0 Kalori`) dan tombol lingkaran `+` di pojok kanan bawah foto.
- Hapus angka volume (`220 ml`, `240 ml`, dan seterusnya) dari kartu produk; seragamkan slot metadata kanan menjadi nama kategori (`Signature`, `Kopi`, `Non-Kopi`, `Makanan`, `Snack`).
- Gunakan `CartCustomerControls` dan `CartPromoCard` dari `frontend/components/CartPromoAndCustomer.js`.

## 4. Pop-up Tambah Produk (`frontend/app/kasir/page.js`)
- Hapus pill volume `ml` di samping judul produk pada header pop-up.
- Pasang `CupSizeSelector` dari `frontend/components/CupSizeSelector.js` tepat di bawah `Pilih Penyajian`.
- Sertakan `cupSize` (`regular` atau `big`) pada item keranjang, harga tampil, struk, dan tiket antrean barista (`/barista`).

## 5. Sinkronisasi Admin & Backend
- `frontend/app/produk/page.js` dan `backend/routes/products.js`: hapus input badge label kartu dan volume wajib di kartu POS; tambahkan `bigSizePriceDelta` (default `5000`) dan `bigSizeRecipeMultiplier` (default `1.35`) untuk kategori minuman.
- `frontend/app/pengaturan/page.js` dan `backend/routes/settings.js`: tambahkan sakelar `enableTableNumber` (default `false`).
- `backend/routes/orders.js`: hitung ulang `price`, `cupSize` memakai `normalizeCupSize` dari `backend/data/cupSizeConfig.js`, pengurangan dan pengembalian stok void memakai `scaleRecipeForCupSize`, `hpp`, dan diskon di sisi server; kirim `discountId` saja dari frontend agar diskon tidak terpotong dua kali.
- `backend/middleware/auth.js` dan `backend/middleware/crypto.js`: wajibkan `JWT_SECRET` saat `NODE_ENV === 'production'`, bungkus `JSON.parse` dalam `try/catch`, dan validasi `header.alg === 'HS256'` serta `typeof payload.exp === 'number'`.
- `frontend/lib/api.js`: tandai error HTTP dengan `err.status = res.status` dan hanya jalankan fallback lokal ketika backend tidak terjangkau.