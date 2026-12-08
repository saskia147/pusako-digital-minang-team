require('dotenv').config();

const express = require('express');
const path = require('path');
const fs = require('fs');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mysql = require('mysql2/promise');

const app = express();
const PORT = process.env.PORT || 3001;
// Koneksi Database MySQL
const db = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'pusako_digital_minang',

    ssl: process.env.DB_SSL === 'true'
        ? {
            ca: fs.readFileSync(
                path.join(__dirname, 'certs', 'isrgrootx1.pem')
            )
        }
        : undefined,

    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

db.getConnection()
    .then(connection => {
        console.log('Database MySQL berhasil terhubung!');
        connection.release();
    })
    .catch(error => {
        console.error('Koneksi database gagal:', error.message);
    });
    
// Membaca data dalam format JSON
app.use(express.json());
app.use(cors());

app.use((req, res, next) => {
    console.log("REQUEST MASUK:", req.method, req.url);
    next();
});

app.use(express.static(path.join(__dirname, '../frontend')));

// API Register
app.post('/api/register', async (req, res) => {
    console.log("ROUTE REGISTER TERPANGGIL!");

    try {
       const { nama, email, password } = req.body;

        if (!nama || !email || !password) {
            return res.status(400).json({
                 message: 'Nama, email, dan password wajib diisi.'
         });
    }

    if (typeof nama !== 'string' || !nama.trim()) {
        return res.status(400).json({
            message: 'Nama tidak boleh kosong.'
        });
    }

    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        return res.status(400).json({
            message: 'Format email tidak valid.'
    });
    }

    if (typeof password !== 'string' || password.length < 8) {
        return res.status(400).json({
            message: 'Password minimal 8 karakter.'
    });
    }
  
        const emailBersih = email.trim().toLowerCase();

        const [users] = await db.execute(
            'SELECT id FROM users WHERE email = ?',
            [emailBersih]
        );

        if (users.length > 0) {
            return res.status(409).json({
                message: 'Email sudah terdaftar.'
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const [hasil] = await db.execute(
            'INSERT INTO users (nama, email, password) VALUES (?, ?, ?)',
            [nama.trim(), emailBersih, hashedPassword]
        );

        res.status(201).json({
            message: 'Registrasi berhasil!',
            user: {
                id: hasil.insertId,
                nama: nama.trim(),
                email: emailBersih
            }
        });

    } catch (error) {
        console.error('Error Register:', error);

        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                message: 'Email sudah terdaftar.'
            });
        }

        res.status(500).json({
            message: 'Terjadi kesalahan pada server.'
        });
    }
});


 // API Login
app.post('/api/login', async (req, res) => {
    try {
        const { email, password } = req.body;

    if (
        typeof email !== 'string' ||
        !email.trim() ||
        typeof password !== 'string' ||
            !password
    ) {
        return res.status(400).json({
            message: 'Email dan password wajib diisi.'
        });
    }

        const emailBersih = email.trim().toLowerCase();

        const [users] = await db.execute(
            'SELECT id, nama, email, password FROM users WHERE email = ?',
            [emailBersih]
        );

        const user = users[0];

        if (!user) {
            return res.status(401).json({
                message: 'Email atau password salah.'
            });
        }

        const passwordCocok = await bcrypt.compare(
            password,
            user.password
        );

        if (!passwordCocok) {
            return res.status(401).json({
                message: 'Email atau password salah.'
            });
        }

        const token = jwt.sign(
            {
                id: user.id,
                email: user.email
            },
            process.env.JWT_SECRET,
            { expiresIn: '1h' }
        );

        res.json({
            message: 'Login berhasil!',
            token,
            user: {
                id: user.id,
                nama: user.nama,
                email: user.email
            }
        });

    } catch (error) {
        console.error('Error Login:', error);

        res.status(500).json({
            message: 'Terjadi kesalahan pada server.'
        });
    }
});


// Middleware Verifikasi Token
function verifyToken(req, res, next) {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
            message: 'Format token tidak valid. Gunakan Bearer Token.'
        });
    }

    const token = authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({
            message: 'Token tidak ditemukan. Silakan login.'
        });
    }

    jwt.verify(
        token,
        process.env.JWT_SECRET,
        (error, decoded) => {
            if (error) {
                return res.status(403).json({
                    message: 'Token tidak valid atau sudah kedaluwarsa.'
                });
            }

            req.user = decoded;
            next();
        }
    );
}

// API Profil Pengguna
app.get('/api/profile', verifyToken, async (req, res) => {
    try {
      
        const [users] = await db.execute(
            'SELECT id, nama, email FROM users WHERE id = ?',
            [req.user.id]
        );

        const user = users[0];

        if (!user) {
            return res.status(404).json({
                message: 'Pengguna tidak ditemukan.'
            });
        }

        res.json({
            message: 'Profil berhasil ditemukan!',
            user: {
                id: user.id,
                nama: user.nama,
                email: user.email
            }
        });

    } catch (error) {
        console.error('Error Profil:', error);

        res.status(500).json({
            message: 'Terjadi kesalahan pada server.'
        });
    }
});


// API Update Profil Pengguna
app.put('/api/profile', verifyToken, async (req, res) => {
    try {
        const { nama, email } = req.body;

        if (
            typeof nama !== 'string' || !nama.trim() ||
            typeof email !== 'string' ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
        ) {
            return res.status(400).json({
                message: 'Nama dan email wajib diisi dengan format yang benar.'
            });
        }

        const namaBaru = nama.trim();
        const emailBaru = email.trim().toLowerCase();

        // Memeriksa apakah email sudah digunakan pengguna lain
        const [existingUsers] = await db.execute(
            'SELECT id FROM users WHERE email = ? AND id != ?',
            [emailBaru, req.user.id]
        );

        if (existingUsers.length > 0) {
            return res.status(409).json({
                message: 'Email sudah digunakan pengguna lain.'
            });
        }

        // Memperbarui data profil
        await db.execute(
            'UPDATE users SET nama = ?, email = ? WHERE id = ?',
            [namaBaru, emailBaru, req.user.id]
        );

        res.json({
            message: 'Profil berhasil diperbarui!',
            user: {
                id: req.user.id,
                nama: namaBaru,
                email: emailBaru
            }
        });

    } catch (error) {
        console.error('Error Update Profil:', error);

        res.status(500).json({
            message: 'Terjadi kesalahan pada server.'
        });
    }
});

// API Pesan / Kontak
// API Pesan / Kontak
app.post('/api/contact', async (req, res) => {
    try {
        const { nama, email, subjek, pesan } = req.body;

        if (
            typeof nama !== 'string' || !nama.trim() ||
            typeof email !== 'string' ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
            typeof pesan !== 'string' || !pesan.trim()
        ) {
            return res.status(400).json({
                message: 'Nama, email, dan pesan wajib diisi dengan format yang benar.'
            });
        }

        const namaBersih = nama.trim();
        const emailBersih = email.trim().toLowerCase();
        const subjekBersih = typeof subjek === 'string' ? subjek.trim() : '';
        const pesanBersih = pesan.trim();

        const [rows] = await db.execute(
            'SELECT COALESCE(MAX(id), 0) + 1 AS idBaru FROM messages'
        );

        const idBaru = rows[0].idBaru;

        await db.execute(
            'INSERT INTO messages (id, nama, email, subjek, pesan) VALUES (?, ?, ?, ?, ?)',
            [idBaru, namaBersih, emailBersih, subjekBersih, pesanBersih]
        );

        res.status(201).json({
            message: 'Pesan berhasil dikirim!',
            id: idBaru
        });

    } catch (error) {
        console.error('Error Pesan:', error);

        res.status(500).json({
            message: 'Terjadi kesalahan pada server.'
        });
    }
});


// API Melihat Semua Pesan
app.get('/api/messages', verifyToken, async (req, res) => {

    try {
        const [messages] = await db.execute(
            'SELECT id, nama, email, pesan, tanggal FROM messages ORDER BY tanggal DESC'
        );

        res.json({
            message: 'Daftar pesan berhasil ditemukan!',
            total: messages.length,
            data: messages
        });

    } catch (error) {
        console.error('Error Membaca Pesan:', error);

        res.status(500).json({
            message: 'Terjadi kesalahan pada server.'
        });
    }
});

// Halaman utama frontend
app.get(['/', '/index.html'], (req, res) => {
    console.log("ROUTE FRONTEND TERPANGGIL!");
    const fileFrontend = path.join(__dirname, '../frontend/index.html');

    res.sendFile(fileFrontend, (err) => {
        if (err) {
            console.error("GAGAL MEMBUKA FRONTEND:", err);
            if (!res.headersSent) {
                res.status(500).send("Frontend gagal dibuka.");
            }
        }
    });
});

// API Data Budaya Minangkabau
app.get('/api/budaya', (req, res) => {

    res.json([
        {
            id: 1,
            nama: "Rumah Gadang",
            kategori: "Rumah Adat",
            deskripsi: "Rumah adat tradisional Minangkabau."
        },
        {
            id: 2,
            nama: "Rendang",
            kategori: "Kuliner",
            deskripsi: "Makanan khas Minangkabau."
        },
        {
            id: 3,
            nama: "Songket Minangkabau",
            kategori: "Kerajinan",
            deskripsi: "Kain tradisional khas Minangkabau."
        }
    ]);
});


// API Adat Minangkabau
app.get('/api/adat', (req, res) => {
    res.json([
        {
            id: 1,
            nama: "Adat Matrilineal",
            kategori: "Sistem Kekerabatan",
            deskripsi: "Sistem kekerabatan Minangkabau berdasarkan garis keturunan ibu."
        },
        {
            id: 2,
            nama: "Adat Perkawinan",
            kategori: "Tradisi",
            deskripsi: "Adat perkawinan yang dilaksanakan berdasarkan ketentuan adat Minangkabau."
        },
        {
            id: 3,
            nama: "Musyawarah Adat",
            kategori: "Tradisi",
            deskripsi: "Pengambilan keputusan melalui musyawarah dan mufakat."
        }
    ]);
});


// API Sejarah Minangkabau
app.get('/api/sejarah', (req, res) => {
    res.json([
        {
            id: 1,
            nama: "Asal Usul Minangkabau",
            kategori: "Sejarah",
            deskripsi: "Minangkabau memiliki sejarah dan tradisi lisan yang diwariskan secara turun-temurun."
        },
        {
            id: 2,
            nama: "Kerajaan Pagaruyung",
            kategori: "Kerajaan",
            deskripsi: "Pagaruyung merupakan kerajaan bersejarah yang berkaitan erat dengan perkembangan Minangkabau."
        },
        {
            id: 3,
            nama: "Perjuangan Tuanku Imam Bonjol",
            kategori: "Pahlawan",
            deskripsi: "Tuanku Imam Bonjol merupakan tokoh penting dalam Perang Padri di Sumatra Barat."
        }
    ]);
});


// API Bahasa Minangkabau
app.get('/api/bahasa', (req, res) => {
    res.json([
        {
            id: 1,
            kata: "Apo",
            arti: "Apa",
            kategori: "Kata Tanya"
        },
        {
            id: 2,
            kata: "Awak",
            arti: "Saya",
            kategori: "Kata Ganti"
        },
        {
            id: 3,
            kata: "Lah",
            arti: "Sudah",
            kategori: "Kata Keterangan"
        },
        {
            id: 4,
            kata: "Baa",
            arti: "Bagaimana",
            kategori: "Kata Tanya"
        },
        {
            id: 5,
            kata: "Tarimo Kasih",
            arti: "Terima Kasih",
            kategori: "Ungkapan"
        }
    ]);
});

// API Wisata Minangkabau
app.get('/api/wisata', (req, res) => {
    res.json([
        {
            id: 1,
            nama: "Jam Gadang",
            lokasi: "Bukittinggi",
            deskripsi: "Menara jam ikonik Sumatera Barat."
        },
        {
            id: 2,
            nama: "Istana Pagaruyung",
            lokasi: "Batusangkar",
            deskripsi: "Bangunan bersejarah Minangkabau."
        },
        {
            id: 3,
            nama: "Lembah Harau",
            lokasi: "Lima Puluh Kota",
            deskripsi: "Wisata alam dengan tebing tinggi."
        },
        {
            id: 4,
            nama: "Danau Maninjau",
            lokasi: "Agam",
            deskripsi: "Danau vulkanik yang indah."
        },
        {
            id: 5,
            nama: "Pantai Air Manis",
            lokasi: "Padang",
            deskripsi: "Pantai dengan legenda Malin Kundang."
        }
    ]);
});

// API Kuliner Minangkabau
app.get('/api/kuliner', (req, res) => {
    res.json([
        {
            id: 1,
            nama: "Rendang",
            asal: "Sumatera Barat",
            deskripsi: "Makanan khas Minangkabau berbahan daging dengan bumbu rempah."
        },
        {
            id: 2,
            nama: "Sate Padang",
            asal: "Padang",
            deskripsi: "Sate dengan kuah kental berbumbu rempah."
        },
        {
            id: 3,
            nama: "Dendeng Balado",
            asal: "Sumatera Barat",
            deskripsi: "Olahan daging sapi dengan sambal cabai merah."
        },
        {
            id: 4,
            nama: "Lamang Tapai",
            asal: "Sumatera Barat",
            deskripsi: "Makanan tradisional dari beras ketan dan tapai."
        },
        {
            id: 5,
            nama: "Gulai Itiak",
            asal: "Koto Gadang",
            deskripsi: "Hidangan bebek dengan bumbu gulai khas Minangkabau."
        }
    ]);
});

// API Kerajinan Minangkabau
app.get('/api/kerajinan', (req, res) => {
    console.log("API KERAJINAN DIPANGGIL!");
    res.json([
        {
            id: 1,
            nama: "Songket Minangkabau",
            asal: "Pandai Sikek",
            deskripsi: "Kain tradisional dengan motif indah yang ditenun menggunakan benang emas."
        },
        {
            id: 2,
            nama: "Sulaman Koto Gadang",
            asal: "Koto Gadang",
            deskripsi: "Kerajinan sulaman tradisional dengan motif yang khas."
        },
        {
            id: 3,
            nama: "Tenun Pandai Sikek",
            asal: "Pandai Sikek",
            deskripsi: "Kain tenun tradisional yang dibuat dengan teknik turun-temurun."
        },
        {
            id: 4,
            nama: "Ukiran Rumah Gadang",
            asal: "Sumatera Barat",
            deskripsi: "Seni ukiran dengan motif flora dan bentuk geometris khas Minangkabau."
        },
        {
            id: 5,
            nama: "Kerajinan Perak",
            asal: "Koto Gadang",
            deskripsi: "Kerajinan logam perak yang dibuat secara tradisional."
        }
    ]);
});


// API Simpan Nilai Kuis
app.post('/api/quiz-scores', verifyToken, async (req, res) => {
    try {
        const { nilai, jumlah_benar, jumlah_soal } = req.body;

        if (
            !Number.isInteger(nilai) ||
            nilai < 0 || nilai > 100 ||
            !Number.isInteger(jumlah_benar) ||
            !Number.isInteger(jumlah_soal) ||
            jumlah_soal <= 0 ||
            jumlah_benar < 0 ||
            jumlah_benar > jumlah_soal
        ) {
            return res.status(400).json({
                message: 'Data nilai kuis tidak valid.'
            });
        }

        const [rows] = await db.execute(
            'SELECT COALESCE(MAX(id), 0) + 1 AS idBaru FROM quiz_scores'
        );

        const idBaru = rows[0].idBaru;

        await db.execute(
            `INSERT INTO quiz_scores
            (id, user_id, nilai, jumlah_benar, jumlah_soal)
            VALUES (?, ?, ?, ?, ?)`,
            [idBaru, req.user.id, nilai, jumlah_benar, jumlah_soal]
        );

        res.status(201).json({
            message: 'Nilai kuis berhasil disimpan!',
            quiz: {
                id: idBaru,
                user_id: req.user.id,
                nilai,
                jumlah_benar,
                jumlah_soal
            }
        });

    } catch (error) {
        console.error('Error Simpan Nilai Kuis:', error);

        res.status(500).json({
            message: 'Terjadi kesalahan pada server.'
        });
    }
});


// API Riwayat Nilai Kuis
app.get('/api/quiz-scores', verifyToken, async (req, res) => {
    try {
        const [rows] = await db.execute(
            `SELECT id, nilai, jumlah_benar, jumlah_soal, tanggal
             FROM quiz_scores
             WHERE user_id = ?
             ORDER BY tanggal DESC`,
            [req.user.id]
        );

        res.status(200).json({
            message: 'Riwayat nilai kuis berhasil diambil!',
            total: rows.length,
            riwayat: rows
        });

    } catch (error) {
        console.error('Error Riwayat Nilai Kuis:', error);

        res.status(500).json({
            message: 'Terjadi kesalahan pada server.'
        });
    }
});


// API Detail Nilai Kuis
app.get('/api/quiz-scores/:id', verifyToken, async (req, res) => {
    try {
        const quizId = Number(req.params.id);

        if (!Number.isInteger(quizId) || quizId <= 0) {
            return res.status(400).json({
                message: 'ID kuis tidak valid.'
            });
        }

        const [rows] = await db.execute(
            `SELECT id, nilai, jumlah_benar, jumlah_soal, tanggal
             FROM quiz_scores
             WHERE id = ? AND user_id = ?`,
            [quizId, req.user.id]
        );

        if (rows.length === 0) {
            return res.status(404).json({
                message: 'Riwayat kuis tidak ditemukan.'
            });
        }

        res.status(200).json({
            message: 'Detail nilai kuis berhasil diambil!',
            quiz: rows[0]
        });

    } catch (error) {
        console.error('Error Detail Nilai Kuis:', error);

        res.status(500).json({
            message: 'Terjadi kesalahan pada server.'
        });
    }
});


// API Hapus Riwayat Nilai Kuis
app.delete('/api/quiz-scores/:id', verifyToken, async (req, res) => {
    try {
        const quizId = Number(req.params.id);

        if (!Number.isInteger(quizId) || quizId <= 0) {
            return res.status(400).json({
                message: 'ID kuis tidak valid.'
            });
        }

        const [result] = await db.execute(
            `DELETE FROM quiz_scores
             WHERE id = ? AND user_id = ?`,
            [quizId, req.user.id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: 'Riwayat kuis tidak ditemukan.'
            });
        }

        res.status(200).json({
            message: 'Riwayat nilai kuis berhasil dihapus!'
        });

    } catch (error) {
        console.error('Error Hapus Nilai Kuis:', error);

        res.status(500).json({
            message: 'Terjadi kesalahan pada server.'
        });
    }
});

// Menjalankan server
console.log("SERVER YANG DIJALANKAN: SERVER.JS TERBARU");

app.listen(PORT, () => {
    console.log(`Server berjalan di http://localhost:${PORT}`);
});
