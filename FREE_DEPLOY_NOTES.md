# ClipForge AI — Catatan Deploy GRATIS (Fly.io Free plan)

> Paket fix ini disiapkan 2026-12-01. Belum di-deploy — file di
> `~/workspace/clipforge-fix/` ini tinggal dipakai untuk deploy.
> Yang diubah di paket ini: `server.ts` (PORT dari env + 1 definisi
> `/api/health` + komentar TikTok SELF_ONLY), `Dockerfile` + `fly.toml`
> (baru), `package.json` (`engines` Node >=20), `.env.example` (tambah
> META_*/INSTAGRAM_REDIRECT_URI/APP_URL/PORT/NODE_ENV),
> `supabase-schema.sql` (tambah 6 tabel yang dipakai kode tapi belum ada).
>
> Update 2026-12-01: `GEMINI_API_KEY` di-SKIP — legacy dari awal pakai Gemini,
> user sudah pindah ke AI lain. Jangan set sebagai secret; alur upload →
> publish 4 platform tidak butuh ini (cuma fitur trend/idea generator yang
> memang sudah stub/kosong).

## 0. Batasan Free plan — baca dulu, jangan kaget ditagih

Fly.io Free plan (info dicek 2026-12-01):

- **Tanpa kartu: kredit $1 sekali pakai, cuma 7 hari.** Setelah itu mesin
  mati. Jadi "gratis tanpa kartu" di Fly.io itu cuma trial 7 hari, bukan
  gratis selamanya.
- **Dengan kartu: allowance $5/bulan.** Mesin di `fly.toml` ini
  (1x `shared-cpu-1x`, RAM 256 MB, always-on) harganya **~$2,19/bulan**,
  jadi muat di dalam $5 — selama cuma 1 mesin ini yang jalan, tanpa
  volume, tanpa Managed Postgres.
- **Jebakan: kalau pemakaian lewat $5, akun OTOMATIS pindah ke Pay As You
  Go dan bulan itu ditagih penuh dari $0 (bukan cuma kelebihannya).**
  Tidak ada hard cap. Jadi pantau usage di dashboard Fly.io tiap minggu;
  kalau mendekati $5, matikan mesin (`fly scale count 0`) atau
  `fly apps destroy` sebelum bulan berganti.
- **Alternatif yang benar-benar $0 selamanya:** jalankan di laptop sendiri
  (`npm run dev`) — gratis, tapi cuma jalan selama laptop nyala, dan
  scheduler 1-menitan ikut mati kalau laptop tidur/mati. Cocok buat tes,
  bukan buat auto-post 24 jam.
- Jangan tambah mesin kedua / volume / Postgres di Fly.io — semuanya
  makan allowance $5.

## 1. Yang harus disiapkan user (belum ada di repo)

1. **Akun Fly.io** (gratis daftar; kartu hanya perlu kalau mau allowance
   $5/bulan — lihat batasan di atas) + install `flyctl` lalu `fly auth login`.
2. **Proyek Supabase** (free tier cukup): URL + anon key + service role key.
3. **OAuth apps** (semuanya gratis dibuat, tapi butuh setup):
   - Google Cloud Console → OAuth client (YouTube): scope
     `youtube.upload`, `youtube.force-ssl`.
   - TikTok Developer Portal → app dengan scope `video.publish`
     (lihat §5 soal audit TikTok).
   - Meta App → Instagram (Graph API) + Facebook Page (Reels).

## 2. Siapkan database Supabase

1. Buka Supabase → SQL Editor → jalankan **seluruh** isi
   `supabase-schema.sql` (versi di paket ini, sudah lengkap).
2. Buat Storage bucket bernama `videos`, set **public**.
3. Kalau SQL lama sudah pernah dijalankan, jalankan lagi file ini —
   aman, semua `CREATE TABLE IF NOT EXISTS` / `CREATE INDEX IF NOT EXISTS`.

## 3. Deploy ke Fly.io

```bash
cd clipforge-fix
fly launch --no-deploy
# Saat ditanya: app name "clipforge-ai", region "sin" (Singapura,
# paling dekat dari Indonesia). Kalau nama sudah dipakai orang lain,
# ganti nama lain dan sesuaikan APP_URL di bawah.

fly secrets set \
  VITE_SUPABASE_URL="" \
  VITE_SUPABASE_ANON_KEY="" \
  SUPABASE_SERVICE_ROLE_KEY="" \
  GOOGLE_CLIENT_ID="" \
  GOOGLE_CLIENT_SECRET="" \
  TIKTOK_CLIENT_KEY="" \
  TIKTOK_CLIENT_SECRET="" \
  TIKTOK_REDIRECT_URI="https://clipforge-ai.fly.dev/api/auth/tiktok/callback" \
  META_APP_ID="" \
  META_APP_SECRET="" \
  INSTAGRAM_REDIRECT_URI="https://clipforge-ai.fly.dev/api/auth/instagram/callback" \
  APP_URL="https://clipforge-ai.fly.dev"

fly deploy
```

Ganti `clipforge-ai.fly.dev` dengan domain hasil `fly launch` kalau beda.

## 4. Update redirect URI OAuth ke domain baru (WAJIB, kalau tidak connect akun gagal)

- Google Cloud Console → OAuth client → Authorized redirect URI:
  `https://<domain>/api/auth/google/callback`
- TikTok Developer Portal → Redirect URI: sama dengan
  `TIKTOK_REDIRECT_URI` di atas.
- Meta App → Valid OAuth Redirect URIs: tambah
  `https://<domain>/api/auth/instagram/callback` dan
  `https://<domain>/api/auth/facebook-reels/callback`.

## 5. Cek hidup + uji 1 klip

```bash
curl https://<domain>/api/health
curl https://<domain>/api/diagnostics
```

- `/api/health` harus `status: ok`, `database: connected`.
- Kalau `database: uninitialized` → secret Supabase salah/belum di-set.
- Lalu buka dashboard → Connected Accounts → konekin 4 akun →
  Upload Center → upload 1 klip PENDEK → jadwalkan 5+ menit ke depan
  (aturan app: minimal 5 menit) atau pakai **Publish Now** → cek
  Distribution Queue + tombol "View Live".

## 6. Peringatan RAM — PENTING di mesin 256 MB

Server ini **membaca seluruh file video ke RAM** (multer + `fs.readFileSync`
/ `Buffer.from` saat publish ke TikTok/FB). Kode mengizinkan upload sampai
500 MB, tapi mesin 256 MB akan **OOM / crash** kalau upload video besar.

- **Di mesin gratis ini: batasi upload ≤100 MB dulu** (klip 60–90 detik
  1080p biasanya 30–80 MB — aman).
- Kalau butuh upload lebih besar, naikkan RAM mesin ke 512 MB / 1 GB
  (`fly scale memory 512`) — tapi itu menaikkan biaya dan menggerus
  allowance $5. Jangan upload 500 MB di 256 MB.

## 7. Batasan lain yang tetap berlaku setelah redeploy

- **TikTok masih PRIVATE-ONLY (`SELF_ONLY`).** Bukan bug — aplikasi TikTok
  belum lolos audit/review TikTok, jadi video ke-post tapi cuma pemilik akun
  yang bisa lihat. Audit TikTok itu proses terpisah (±9 hari–2 minggu kalau
  bersih, 2–6 minggu kalau ditolak) dan TikTok menolak app yang dibingkai
  sebagai "personal account management utility" — ClipForge harus dibingkai
  sebagai public tool (website marketing, privacy policy, demo video).
  Alternatif tanpa audit: mode draft/inbox (scope `video.upload`) — klip
  masuk inbox TikTok creator, tinggal tap post di aplikasi.
- **Bukan instant-post:** upload wajib dijadwalkan ≥5 menit ke depan;
  publish jalan lewat scheduler 1-menitan atau tombol Publish Now.
- **Kuota YouTube:** `videos.insert` ±1.600 unit dari jatah 10.000/hari →
  ~6 upload/hari.
- **Token IG/FB tidak auto-refresh saat publish** (60 hari, reconnect
  manual). TikTok & YouTube refresh otomatis.
- **FB Reels:** scope `publish_video` dicopot di konfigurasi app ini —
  publish bisa gagal permission; verifikasi ulang di Meta App.
- Jangan jalankan >1 replica mesin: quota tracker + antrean in-memory
  bisa double-publish.

## 8. Kalau mau berhenti total (biar $0)

```bash
fly scale count 0        # matikan mesin, app tetap ada
# atau
fly apps destroy clipforge-ai   # hapus app sekalian
```

Cek usage terakhir di https://fly.io/dashboard sebelum bulan berganti.
