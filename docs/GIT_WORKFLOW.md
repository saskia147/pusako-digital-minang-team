# PUSAKO DIGITAL MINANG

## Git Workflow Guidelines

### 1. Tujuan
Dokumen ini menjadi pedoman kolaborasi pengembangan kode Pusako Digital Minang untuk seluruh anggota tim.

### 2. Struktur Branch
- `main`: Branch utama untuk kode stabil dan siap dirilis.
- `development`: Branch integrasi untuk menggabungkan dan menguji pekerjaan anggota.
- `feature/*`: Branch untuk pengembangan fitur.
- `fix/*`: Branch untuk perbaikan bug.

### 3. Aturan Branch
1. Ambil pekerjaan dari branch `development` terbaru.
2. Buat branch khusus sesuai fitur yang dikerjakan.
3. Jangan mengubah branch `main` secara langsung.
4. Gunakan satu branch untuk satu pekerjaan atau fitur.

Contoh:
- `feature/homepage`
- `feature/kamus-minang`
- `feature/budaya-content`
- `fix/navbar-responsive`

### 4. Format Commit
Gunakan format: `type: description`

Jenis commit:
- `feat`: Penambahan fitur.
- `fix`: Perbaikan bug.
- `style`: Perubahan tampilan atau format kode.
- `docs`: Perubahan dokumentasi.
- `refactor`: Perapian struktur kode.
- `test`: Penambahan atau perbaikan pengujian.

Contoh:
- `feat: add homepage section`
- `fix: repair search function`
- `style: update navbar layout`
- `docs: add git workflow guidelines`

### 5. Pull Request Workflow
1. Buat branch fitur dari `development`.
2. Kerjakan perubahan pada branch masing-masing.
3. Lakukan commit dan push.
4. Buat Pull Request dengan base branch `development`.
5. Reviewer memeriksa kode dan memberikan catatan.
6. Jika sudah sesuai, Pull Request dapat di-merge.
7. Penggabungan ke `main` dilakukan setelah pengujian dan persetujuan release.

### 6. Ketentuan Review
- Periksa kesesuaian perubahan dengan kebutuhan fitur.
- Pastikan tidak ada konflik yang belum diselesaikan.
- Periksa fungsi dan tampilan yang terdampak.
- Jangan menggabungkan perubahan yang memiliki bug kritis.
- Gunakan komentar Pull Request untuk mencatat revisi.

### 7. Ketentuan Umum
Seluruh anggota wajib menjaga konsistensi branch, commit, dan dokumentasi. Perubahan kode harus dapat ditelusuri melalui riwayat commit dan Pull Request.

---
Project: Pusako Digital Minang
Document: Git Workflow Guidelines
