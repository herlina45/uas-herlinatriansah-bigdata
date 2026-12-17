# Nommie — A little mix, a lovely dish.

**Nommie** adalah aplikasi web berbasis *Artificial Intelligence* (AI) yang membantu pengguna menemukan ide resep makanan berdasarkan bahan-bahan yang tersedia di rumah, lengkap dengan preferensi memasak, pemisahan bahan tersedia dan bahan tambahan, serta langkah memasak yang mudah diikuti.

Aplikasi ini dibuat untuk memenuhi tugas **UAS Mata Kuliah Pengantar Big Data**.

## Fitur Utama
- **Ingredient Input:** Menambahkan bahan makanan dalam bentuk *chips/tags* dengan validasi input kosong dan saran bahan cepat.
- **Additional Preferences:** Mengatur waktu memasak (`kurang dari 15 menit`, `15–30 menit`, `lebih dari 30 menit`), tingkat kesulitan (`Easy`, `Medium`, `Hard`), dan jumlah porsi.
- **AI Recipe Generator:** Menghasilkan rekomendasi resep melalui endpoint backend `/api/recipe` yang terhubung ke **OpenRouter API**.
- **Ingredient Suggestions:** Memisahkan secara jelas bahan yang sudah dimiliki pengguna dengan bahan tambahan yang diperlukan.
- **Cooking Instructions:** Menyajikan langkah memasak berurutan dengan bahasa yang ramah dan mudah dipahami.

## Teknologi yang Digunakan
- **Frontend:** HTML5, CSS3 (tema *Pastel Matcha Strawberry*), JavaScript Vanilla, *Responsive Web Design*.
- **Backend:** Node.js, Vercel Serverless Functions (`/api/recipe`).
- **AI Integration:** OpenRouter API (`https://openrouter.ai/api/v1/chat/completions`) dengan model gratis yang dapat diatur lewat *environment variable*.
- **Version Control & Deployment:** Git, GitHub, dan Vercel.

## Struktur Project
```text
nommie/
├── api/
│   └── recipe.js
├── index.html
├── style.css
├── script.js
├── package.json
├── .env.example
├── .gitignore
└── README.md