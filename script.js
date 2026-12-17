// State daftar bahan yang dimasukkan pengguna
let ingredients = [];

// Referensi elemen DOM
const ingredientInput = document.getElementById("ingredient-input");
const addIngredientBtn = document.getElementById("add-ingredient-btn");
const chipsContainer = document.getElementById("chips-container");
const inputError = document.getElementById("input-error");
const quickPickButtons = document.querySelectorAll(".chip-suggestion");

const cookTimeSelect = document.getElementById("cook-time");
const difficultySelect = document.getElementById("difficulty");
const servingsInput = document.getElementById("servings");

const recipeForm = document.getElementById("recipe-form");
const generateBtn = document.getElementById("generate-btn");
const clearBtn = document.getElementById("clear-btn");

const loadingState = document.getElementById("loading-state");
const emptyState = document.getElementById("empty-state");
const recipeResult = document.getElementById("recipe-result");

// Membersihkan pesan error
function clearError() {
  inputError.textContent = "";
}

// Menampilkan pesan error
function showError(message) {
  inputError.textContent = message;
}

// Merender daftar chips bahan makanan
function renderChips() {
  chipsContainer.innerHTML = "";

  ingredients.forEach((item, index) => {
    const chip = document.createElement("span");
    chip.className = "ingredient-chip";

    const label = document.createElement("span");
    label.textContent = item;

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "chip-remove";
    removeBtn.setAttribute("aria-label", `Hapus ${item}`);
    removeBtn.textContent = "×";
    removeBtn.addEventListener("click", () => {
      ingredients.splice(index, 1);
      renderChips();
      clearError();
    });

    chip.appendChild(label);
    chip.appendChild(removeBtn);
    chipsContainer.appendChild(chip);
  });
}

// Menambah bahan baru (hindari duplikat case-insensitive)
function addIngredient(rawValue) {
  const cleaned = rawValue.trim();
  if (!cleaned) {
    showError("Nama bahan tidak boleh kosong.");
    return;
  }

  const exists = ingredients.some(
    (item) => item.toLowerCase() === cleaned.toLowerCase(),
  );
  if (exists) {
    showError(`"${cleaned}" sudah ada di daftar bahan.`);
    return;
  }

  ingredients.push(cleaned);
  ingredientInput.value = "";
  clearError();
  renderChips();
}

// Menampilkan kartu error yang ramah di area hasil resep
function renderErrorState(message) {
  loadingState.classList.add("hidden");
  emptyState.classList.add("hidden");
  recipeResult.classList.remove("hidden");

  recipeResult.innerHTML = `
    <article class="card status-card">
      <p class="status-title" style="color: var(--error-color);">Yah, gagal membuat resep</p>
      <p class="status-sub">${escapeHtml(message)}</p>
    </article>
  `;
}

// Mengirim bahan dan preferensi ke endpoint backend /api/recipe
async function fetchRecipeFromAI(userIngredients, preferences) {
  const response = await fetch("/api/recipe", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      ingredients: userIngredients,
      preferences,
    }),
  });

  let data = null;
  try {
    data = await response.json();
  } catch {
    throw new Error("Respons dari server tidak dapat dibaca.");
  }

  if (!response.ok) {
    throw new Error(
      data?.error ||
        `Terjadi kesalahan pada server (status ${response.status}).`,
    );
  }

  if (!data || !data.recipe) {
    throw new Error("Server mengembalikan data resep yang kosong.");
  }

  return data;
}

// Menampilkan hasil resep ke layar
function renderRecipe(recipe, modelUsed) {
  emptyState.classList.add("hidden");
  loadingState.classList.add("hidden");
  recipeResult.classList.remove("hidden");

  const availableHtml = recipe.availableIngredients
    .map((item) => `<li>${escapeHtml(item)}</li>`)
    .join("");

  const additionalHtml =
    recipe.additionalIngredients && recipe.additionalIngredients.length > 0
      ? `<ul class="clean-list">${recipe.additionalIngredients
          .map((item) => `<li>${escapeHtml(item)}</li>`)
          .join("")}</ul>`
      : `<p class="status-sub">Tidak ada bahan tambahan yang diperlukan—semua bahan sudah tersedia!</p>`;

  const stepsHtml = recipe.steps
    .map((step) => `<li>${escapeHtml(step)}</li>`)
    .join("");

  recipeResult.innerHTML = `
    <article class="card">
      <div class="recipe-header">
        <h2 class="recipe-title">${escapeHtml(recipe.title)}</h2>
        <span class="demo-badge">Resep AI • ${escapeHtml(modelUsed || "OpenRouter")}</span>
      </div>
      <p class="recipe-desc">${escapeHtml(recipe.description)}</p>

      <div class="meta-badges">
        <div class="meta-item"><strong>Waktu:</strong> ${escapeHtml(recipe.cookTime)}</div>
        <div class="meta-item"><strong>Kesulitan:</strong> ${escapeHtml(recipe.difficulty)}</div>
        <div class="meta-item"><strong>Porsi:</strong> ${escapeHtml(recipe.servings)}</div>
      </div>

      <div class="ingredients-columns">
        <div class="box-panel">
          <h3>Bahan yang Sudah Dimiliki</h3>
          <ul class="clean-list">${availableHtml}</ul>
        </div>
        <div class="box-panel highlight-pink">
          <h3>Bahan Tambahan yang Diperlukan</h3>
          ${additionalHtml}
        </div>
      </div>

      <div class="box-panel">
        <h3>Langkah Memasak</h3>
        <ol class="step-list">${stepsHtml}</ol>
      </div>
    </article>
  `;
}

// Helper sederhana mencegah injeksi HTML
function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = String(text);
  return div.innerHTML;
}

// Event listeners
addIngredientBtn.addEventListener("click", () => {
  addIngredient(ingredientInput.value);
  ingredientInput.focus();
});

ingredientInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    addIngredient(ingredientInput.value);
  }
});

quickPickButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const value = btn.getAttribute("data-ingredient");
    if (value) addIngredient(value);
  });
});

recipeForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearError();

  // Jika user mengetik bahan di input tapi lupa menekan Enter/Tambah, bantu masukkan otomatis
  if (ingredientInput.value.trim() !== "") {
    addIngredient(ingredientInput.value);
  }

  if (ingredients.length === 0) {
    showError("Masukkan minimal satu bahan makanan terlebih dahulu.");
    ingredientInput.focus();
    return;
  }

  const preferences = {
    cookTime: cookTimeSelect.value,
    difficulty: difficultySelect.value,
    servings: Math.max(1, Math.min(12, Number(servingsInput.value) || 2)),
  };

  emptyState.classList.add("hidden");
  recipeResult.classList.add("hidden");
  loadingState.classList.remove("hidden");
  generateBtn.disabled = true;

  try {
    const result = await fetchRecipeFromAI([...ingredients], preferences);
    renderRecipe(result.recipe, result.modelUsed);
  } catch (err) {
    renderErrorState(
      err?.message ||
        "Gagal terhubung ke server AI. Pastikan koneksi internet aktif dan coba lagi.",
    );
  } finally {
    generateBtn.disabled = false;
  }
});

clearBtn.addEventListener("click", () => {
  ingredients = [];
  ingredientInput.value = "";
  cookTimeSelect.value = "15–30 menit";
  difficultySelect.value = "Easy";
  servingsInput.value = "2";
  clearError();
  renderChips();
  recipeResult.classList.add("hidden");
  loadingState.classList.add("hidden");
  emptyState.classList.remove("hidden");
});
