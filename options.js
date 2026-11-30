const $ = id => document.getElementById(id);

function flash(msg) {
  $("flash").textContent = msg;
  setTimeout(() => { $("flash").textContent = ""; }, 2500);
}

async function load() {
  const { erpCreds } = await chrome.storage.local.get("erpCreds");
  if (!erpCreds) return;
  $("userId").value = erpCreds.userId || "";
  $("password").value = erpCreds.password || "";
  (erpCreds.questions || []).slice(0, 3).forEach((q, i) => {
    $("q" + i).value = q.question || "";
    $("a" + i).value = q.answer || "";
  });
}

$("showPw").addEventListener("change", () => {
  $("password").type = $("showPw").checked ? "text" : "password";
});

$("f").addEventListener("submit", async e => {
  e.preventDefault();
  const userId = $("userId").value.trim();
  const password = $("password").value;
  if (!userId || !password) {
    flash("User ID and password are required.");
    return;
  }
  const questions = [0, 1, 2]
    .map(i => ({ question: $("q" + i).value.trim(), answer: $("a" + i).value.trim() }))
    .filter(q => q.question && q.answer);

  await chrome.storage.local.set({ erpCreds: { userId, password, questions } });
  flash("Saved.");
});

$("clear").addEventListener("click", async () => {
  await chrome.storage.local.remove("erpCreds");
  document.querySelectorAll("input[type=text], input[type=password]").forEach(el => { el.value = ""; });
  flash("Cleared.");
});

load();
