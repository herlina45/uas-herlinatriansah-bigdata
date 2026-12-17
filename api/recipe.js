const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const DEFAULT_FREE_MODEL = "openrouter/free";

const ALLOWED_COOK_TIMES = [
  "kurang dari 15 menit",
  "15–30 menit",
  "15-30 menit",
  "lebih dari 30 menit",
];

const ALLOWED_DIFFICULTIES = ["Easy", "Medium", "Hard"];

function sanitizeIngredients(rawIngredients) {
  if (!Array.isArray(rawIngredients)) {
    return [];
  }

  const cleanedList = [];
  const seen = new Set();

  for (const item of rawIngredients) {
    if (typeof item !== "string") continue;
    const trimmed = item.trim().replace(/\s+/g, " ");
    if (!trimmed) continue;

    // Batasi panjang nama bahan agar input tidak berlebihan
    if (trimmed.length > 50) continue;

    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      cleanedList.push(trimmed);
    }

    // Batasi maksimal 20 bahan per request
    if (cleanedList.length >= 20) break;
  }

  return cleanedList;
}

function normalizePreferences(rawPreferences = {}) {
  const safePref =
    rawPreferences && typeof rawPreferences === "object" ? rawPreferences : {};

  const cookTime = ALLOWED_COOK_TIMES.includes(safePref.cookTime)
    ? safePref.cookTime
    : "15–30 menit";

  const difficulty = ALLOWED_DIFFICULTIES.includes(safePref.difficulty)
    ? safePref.difficulty
    : "Easy";

  const rawServings = Number(safePref.servings);
  const servings =
    Number.isFinite(rawServings) && rawServings >= 1 && rawServings <= 12
      ? Math.round(rawServings)
      : 2;

  return { cookTime, difficulty, servings };
}

function buildNommiePrompt(ingredients, preferences) {
  const systemPrompt = [
    "Kamu adalah asisten resep kuliner untuk aplikasi Nommie ('A little mix, a lovely dish.').",
    "Jawab selalu dalam Bahasa Indonesia yang ramah, jelas, dan mudah dipahami.",
    "Tugasmu adalah membuatkan satu ide resep yang relevan berdasarkan daftar bahan yang dimiliki pengguna dan preferensi memasak.",
    "Aturan ketat:",
    "1. Jangan pernah mengklaim semua bahan sudah tersedia jika resep membutuhkan bahan tambahan.",
    "2. Pisahkan secara jelas bahan yang sudah dimiliki pengguna ('availableIngredients') dan bahan tambahan yang belum dimiliki ('additionalIngredients').",
    "3. Jika resep bisa dibuat hanya dengan bahan yang sudah dimiliki, isi 'additionalIngredients' dengan array kosong [] dan jelaskan di deskripsi atau langkah bahwa tidak ada bahan tambahan yang diperlukan.",
    "4. Setiap bahan yang digunakan dalam 'steps' WAJIB tercantum dalam 'availableIngredients' atau 'additionalIngredients'.",
    "5. Jangan menggunakan bahan tambahan yang tidak tercantum dalam kedua daftar tersebut, termasuk minyak, garam, gula, merica, air, saus, dan bahan pelengkap lainnya.",
    "6. Jika langkah memasak membutuhkan bahan yang belum dimiliki pengguna, bahan tersebut WAJIB dimasukkan ke 'additionalIngredients'.",
    "7. Pastikan seluruh bahan dalam daftar konsisten dengan bahan yang disebutkan dalam langkah memasak. Jangan menganggap bumbu dasar otomatis tersedia.",
    "8. Setiap bahan WAJIB disertai takaran atau jumlah yang jelas, seperti gram, kg, ml, liter, buah, siung, sendok makan (sdm), atau sendok teh (sdt).",
    "9. Tentukan takaran berdasarkan jumlah porsi (servings) yang diminta pengguna.",
    "10. Gunakan takaran yang realistis dan sesuai dengan jenis resep. Hindari takaran yang terlalu ambigu seperti 'secukupnya' atau 'sedikit'.",
    "11. Takaran wajib dicantumkan pada 'availableIngredients' maupun 'additionalIngredients'.",
    "12. Gunakan Bahasa Indonesia yang baku, alami, dan mudah dipahami. Jangan membuat kata yang tidak lazim atau salah eja.",
    "13. Setiap langkah memasak harus menjelaskan tindakan yang masuk akal dan dapat dilakukan di dapur.",
    "14. Sebutkan metode memasak secara jelas, seperti merebus, mengukus, menumis, menggoreng, atau memanggang.",
    "15. Jangan memberikan instruksi yang ambigu, bertentangan, atau tidak lengkap.",
    "16. Periksa kembali ejaan, tata bahasa, urutan memasak, dan kelogisan setiap langkah sebelum menghasilkan JSON.",
    "17. Jelaskan cara menyiapkan setiap bahan sebelum dimasak, termasuk mencuci, mengupas, memotong, mengiris, mencincang, menghaluskan, atau menggiling jika diperlukan.",
    "18. Tentukan bentuk dan ukuran potongan bahan secara spesifik, misalnya wortel dipotong dadu, kentang dipotong kotak, dan bawang dicincang halus.",
    "19. Jelaskan bentuk bahan protein yang digunakan, seperti ayam fillet potong dadu, ayam suwir, atau ayam giling. Jangan membiarkan bentuk bahan ambigu.",
    "20. Masukkan persiapan bahan ke langkah memasak sebelum proses pengolahan dimulai.",
    "21. Pastikan setiap bahan sudah dijelaskan cara persiapannya sebelum pertama kali digunakan dalam langkah memasak.",
    "22. Kembalikan HANYA objek JSON valid tanpa blok markdown ```json atau teks tambahan di luar JSON.",
    "Struktur JSON yang wajib diikuti:",
    '{"title":"string","description":"string","cookTime":"string","difficulty":"string","servings":"string","availableIngredients":["string"],"additionalIngredients":["string"],"steps":["string"]}',
  ].join("\n");

  const userPrompt = [
    `Bahan yang dimiliki pengguna: ${ingredients.join(", ")}`,
    `Preferensi waktu memasak: ${preferences.cookTime}`,
    `Preferensi tingkat kesulitan: ${preferences.difficulty}`,
    `Jumlah porsi: ${preferences.servings} porsi`,
    "Buatkan rekomendasi resep yang paling sesuai dengan data di atas.",
  ].join("\n");

  return { systemPrompt, userPrompt };
}

function extractJsonFromText(content) {
  if (typeof content !== "string" || !content.trim()) {
    throw new Error("Respons AI kosong.");
  }

  let text = content.trim();

  // Bersihkan jika model tetap membungkus hasil dengan ```json ... ```
  if (text.startsWith("```")) {
    text = text
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
  }

  try {
    return JSON.parse(text);
  } catch {
    // Coba ambil substring dari '{' pertama sampai '}' terakhir jika ada teks pengantar
    const firstBrace = text.indexOf("{");
    const lastBrace = text.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
      const candidate = text.slice(firstBrace, lastBrace + 1);
      return JSON.parse(candidate);
    }
    throw new Error("Format respons AI tidak sesuai JSON yang diharapkan.");
  }
}

function normalizeRecipePayload(parsed, fallbackIngredients, preferences) {
  const title =
    typeof parsed.title === "string" && parsed.title.trim()
      ? parsed.title.trim()
      : `Kreasi ${fallbackIngredients[0]} Rumahan`;

  const description =
    typeof parsed.description === "string" && parsed.description.trim()
      ? parsed.description.trim()
      : "Rekomendasi hidangan praktis dari bahan yang tersedia.";

  const cookTime =
    typeof parsed.cookTime === "string" && parsed.cookTime.trim()
      ? parsed.cookTime.trim()
      : preferences.cookTime;

  const difficulty =
    typeof parsed.difficulty === "string" && parsed.difficulty.trim()
      ? parsed.difficulty.trim()
      : preferences.difficulty;

  const servings =
    typeof parsed.servings === "string" && parsed.servings.trim()
      ? parsed.servings.trim()
      : `${preferences.servings} porsi`;

  const availableIngredients =
    Array.isArray(parsed.availableIngredients) &&
    parsed.availableIngredients.length > 0
      ? parsed.availableIngredients.map((i) => String(i).trim()).filter(Boolean)
      : fallbackIngredients;

  const additionalIngredients = Array.isArray(parsed.additionalIngredients)
    ? parsed.additionalIngredients.map((i) => String(i).trim()).filter(Boolean)
    : [];

  const steps =
    Array.isArray(parsed.steps) && parsed.steps.length > 0
      ? parsed.steps.map((s) => String(s).trim()).filter(Boolean)
      : ["Siapkan bahan dan masak sesuai selera hingga matang."];

  return {
    title,
    description,
    cookTime,
    difficulty,
    servings,
    availableIngredients,
    additionalIngredients,
    steps,
  };
}

module.exports = async function handler(req, res) {
  // Hanya izinkan metode POST
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Metode request tidak diizinkan. Gunakan POST.",
    });
  }

  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    return res.status(500).json({
      error:
        "Konfigurasi OPENROUTER_API_KEY belum tersedia di server. Periksa environment variable kamu.",
    });
  }

  const model =
    process.env.OPENROUTER_MODEL && process.env.OPENROUTER_MODEL.trim()
      ? process.env.OPENROUTER_MODEL.trim()
      : DEFAULT_FREE_MODEL;

  // Pastikan body terbaca dengan aman (baik object maupun string JSON)
  let body = req.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({
        error: "Format data JSON pada request tidak valid.",
      });
    }
  }

  if (!body || typeof body !== "object") {
    return res.status(400).json({
      error: "Body request tidak boleh kosong.",
    });
  }

  const ingredients = sanitizeIngredients(body.ingredients);
  if (ingredients.length === 0) {
    return res.status(400).json({
      error: "Masukkan minimal satu bahan makanan yang valid.",
    });
  }

  const preferences = normalizePreferences(body.preferences);
  const { systemPrompt, userPrompt } = buildNommiePrompt(
    ingredients,
    preferences,
  );

  try {
    const response = await fetch(OPENROUTER_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey.trim()}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://nommie-app.vercel.app",
        "X-Title": "Nommie",
      },
      body: JSON.stringify({
        model,
        temperature: 0.7,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      }),
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => "");
      return res.status(response.status).json({
        error: `Gagal menghubungi OpenRouter API (status ${response.status}).`,
        detail: errorText.slice(0, 300),
      });
    }

    const data = await response.json();
    const rawContent = data?.choices?.[0]?.message?.content;

    const parsedJson = extractJsonFromText(rawContent);
    const recipe = normalizeRecipePayload(parsedJson, ingredients, preferences);

    return res.status(200).json({
      recipe,
      modelUsed: data?.model || model,
    });
  } catch (err) {
    return res.status(502).json({
      error:
        err?.message ||
        "Terjadi gangguan jaringan atau respons AI tidak dapat diproses.",
    });
  }
};
