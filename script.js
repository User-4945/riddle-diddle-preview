// 🌗 Theme toggle logic
const toggleBtn = document.getElementById("theme-toggle");
const body = document.body;

function applyTheme(theme) {
  body.classList.toggle("dark", theme === "dark");
  toggleBtn.textContent = theme === "dark" ? "🌞" : "🌙";
  localStorage.setItem("theme", theme);
}

toggleBtn.addEventListener("click", () => {
  const newTheme = body.classList.contains("dark") ? "light" : "dark";
  applyTheme(newTheme);
});

let allRiddles = [];

window.addEventListener("load", async () => {
  const savedTheme = localStorage.getItem("theme");
  applyTheme(savedTheme || (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));

  try {
    const res = await fetch("riddles.json");
    allRiddles = await res.json();
  } catch (err) {
    console.error("Failed to load local riddles:", err);
  }

  updateStreakDisplay();
  loadRiddle();
});

// 🧩 Load riddle from local JSON
function loadRiddle() {
  const selectedDifficulty = document.getElementById("difficulty-filter")?.value;
  const filtered = selectedDifficulty
    ? allRiddles.filter(r => r.difficulty === selectedDifficulty)
    : allRiddles;

  if (filtered.length === 0) {
    document.getElementById("riddle-text").textContent = "⚠️ No riddles found for this difficulty.";
    return;
  }

  const riddle = filtered[Math.floor(Math.random() * filtered.length)];
  displayRiddle(riddle.question, riddle.answer, riddle.difficulty, riddle.category, "Local");
}

// 🔑 API Ninjas key. Anything in front-end code is public, so keep your real key out of the repo.
// Get one at https://api-ninjas.com and paste it here on your own machine only.
const API_NINJAS_KEY = "";

// 🌐 Load riddle from API Ninjas
async function fetchRiddleFromAPI() {
  if (!API_NINJAS_KEY) {
    document.getElementById("riddle-text").textContent = "⚠️ Add an API Ninjas key in script.js to use this.";
    return;
  }

  try {
    const response = await fetch("https://api.api-ninjas.com/v1/riddles", {
      headers: { "X-Api-Key": API_NINJAS_KEY }
    });
    const data = await response.json();
    const riddle = data[0];
    displayRiddle(riddle.question, riddle.answer, "unknown", "api", "API Ninjas");
  } catch (error) {
    console.error("API error:", error);
    document.getElementById("riddle-text").textContent = "⚠️ Failed to load riddle from API.";
  }
}

// 🧩 Display riddle
function displayRiddle(question, answer, difficulty, category, source) {
  const riddleText = document.getElementById("riddle-text");
  riddleText.textContent = question;
  riddleText.dataset.answer = answer.toLowerCase();
  riddleText.dataset.difficulty = difficulty;
  riddleText.dataset.category = category;
  riddleText.dataset.solved = "false";

  const meta = document.getElementById("riddle-meta");
  meta.textContent = `🧩 Difficulty: ${difficulty} • Category: ${category} • Source: ${source}`;

  document.getElementById("answer").value = "";
  document.getElementById("feedback").textContent = "";
  document.getElementById("show-answer-btn").style.display = "none";
}

// 🔤 Lowercase, strip punctuation, and drop a leading "a", "an" or "the" so "A map" and "map" both match
function normalizeAnswer(text) {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(a|an|the)\s+/, "");
}

// ✅ Answer checking
function checkAnswer() {
  const input = document.getElementById("answer");
  const feedback = document.getElementById("feedback");
  const correct = normalizeAnswer(document.getElementById("riddle-text").dataset.answer);
  const userAnswer = normalizeAnswer(input.value);

  if (!userAnswer) {
    feedback.textContent = "❌ Please enter an answer.";
    feedback.style.color = "red";
    return;
  }

  if (document.getElementById("riddle-text").dataset.solved === "true") {
    feedback.textContent = "✅ Already solved. Load another riddle!";
    feedback.style.color = "green";
    return;
  }

  if (userAnswer === correct) {
    feedback.textContent = "✅ Correct!";
    feedback.style.color = "green";
    document.getElementById("show-answer-btn").style.display = "none";
    document.getElementById("riddle-text").dataset.solved = "true";
    updateStreak(true);
  } else {
    feedback.textContent = "❌ Try again!";
    feedback.style.color = "red";
    input.classList.add("shake");
    document.getElementById("show-answer-btn").style.display = "inline-block";
    setTimeout(() => input.classList.remove("shake"), 300);
    updateStreak(false);
  }
}

// 👀 Reveal answer
function showAnswer() {
  const correct = document.getElementById("riddle-text").dataset.answer;
  const feedback = document.getElementById("feedback");
  feedback.textContent = `💡 The answer is: ${correct}`;
  feedback.style.color = "goldenrod";
  document.getElementById("show-answer-btn").style.display = "none";
}

// 🔥 Streak tracking
function updateStreak(correct) {
  let streak = parseInt(localStorage.getItem("streak") || "0");
  streak = correct ? streak + 1 : 0;
  localStorage.setItem("streak", streak);
  updateStreakDisplay();
}

function updateStreakDisplay() {
  const streak = parseInt(localStorage.getItem("streak") || "0");
  const badgeShelf = document.getElementById("badge-shelf");
  let badges = [];

  if (streak >= 3) badges.push("🧠");
  if (streak >= 5) badges.push("🪄");
  if (streak >= 10) badges.push("👑");

  badgeShelf.innerHTML = `🔥 Streak: ${streak} ${badges.join(" ")}`;
}