
import { createClient } from "@supabase/supabase-js";
import "./style.css";

const $ = s => document.querySelector(s);

const url = import.meta.env.VITE_SUPABASE_URL;
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY;

const supabase = url && anon
  ? createClient(url, anon)
  : null;

let lang = localStorage.getItem("iv-lang") || "en";
let user = null;
let analysis = null;
let history = [];

const words = {
  en: {
    title: "Idea Validator",
    tagline: "Validate before you build.",
    idea: "Describe your startup idea",
    audience: "Who is your target customer?",
    problem: "What problem are you solving?",
    model: "Potential business model",
    analyze: "Analyze my idea",
    assessment: "Validation assessment",
    advisor: "AI startup advisor",
    login: "Sign in",
    signup: "Create account",
    logout: "Sign out",
    email: "Email",
    password: "Password",
    send: "Send",
    question: "Ask about customers, pricing or your next test",
    required: "Please sign in and describe your idea first.",
    error: "Something went wrong.",
    empty: "Your assessment will appear here."
  },
  ar: {
    title: "مدقّق الأفكار",
    tagline: "اختبر فكرتك قبل أن تبنيها.",
    idea: "اشرح فكرة مشروعك",
    audience: "من العميل المستهدف؟",
    problem: "ما المشكلة التي تحلّها؟",
    model: "نموذج العمل المحتمل",
    analyze: "حلّل فكرتي",
    assessment: "تقييم الفكرة",
    advisor: "مستشار المشاريع الذكي",
    login: "تسجيل الدخول",
    signup: "إنشاء حساب",
    logout: "تسجيل الخروج",
    email: "البريد الإلكتروني",
    password: "كلمة المرور",
    send: "إرسال",
    question: "اسأل عن العملاء أو التسعير أو التجربة التالية",
    required: "سجّل الدخول واشرح فكرتك أولاً.",
    error: "حدث خطأ. حاول مرة أخرى.",
    empty: "سيظهر التقييم هنا."
  }
};

const t = key => words[lang][key] || key;

const esc = value => String(value ?? "").replace(
  /[&<>"']/g,
  c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[c]
);

function render() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";

  $("#app").innerHTML = `
    <header>
      <div class="brand">✳ ${t("title")}</div>
      <div class="actions">
        <button id="language">${lang === "en" ? "العربية" : "English"}</button>
        ${user ? `<button id="logout">${t("logout")}</button>` : ""}
      </div>
    </header>

    <main>
      <section class="hero">
        <p class="eyebrow">FOUNDER TOOLKIT</p>
        <h1>${t("tagline")}</h1>
        <p>Turn assumptions into small, testable experiments.</p>
      </section>

      ${user ? "" : `
        <section class="panel auth">
          <h2>Your founder workspace</h2>
          <form id="auth-form">
            <label>${t("email")}
              <input id="email" type="email" required>
            </label>
            <label>${t("password")}
              <input id="password" type="password"
                     minlength="6" required>
            </label>
            <button type="button" id="login">${t("login")}</button>
            <button type="button" id="signup">${t("signup")}</button>
            <p id="auth-status" role="status"></p>
          </form>
        </section>
      `}

      <div class="columns">
        <section class="panel">
          <h2>01 · ${t("idea")}</h2>
          <form id="idea-form">
            <label>${t("idea")}
              <textarea id="idea" required minlength="10"
                maxlength="6000"
                placeholder="What are you building, for whom, and why?"></textarea>
            </label>
            <label>${t("audience")}
              <input id="audience" maxlength="1500">
            </label>
            <label>${t("problem")}
              <textarea id="problem" maxlength="2000"></textarea>
            </label>
            <label>${t("model")}
              <input id="model" maxlength="1500">
            </label>
            <button class="primary" id="analyze" type="submit">
              ${t("analyze")}
            </button>
            <p id="status" role="status"></p>
          </form>
        </section>

        <section class="panel">
          <h2>02 · ${t("assessment")}</h2>
          <div id="result">${t("empty")}</div>
        </section>
      </div>

      <section class="panel advisor">
        <h2>03 · ${t("advisor")}</h2>
        <div id="chat-log"></div>
        <form id="chat-form">
          <input id="question" required maxlength="3000"
            placeholder="${t("question")}">
          <button class="primary" id="send">${t("send")}</button>
        </form>
      </section>

      <footer>
        AI-generated guidance is not proof of demand or a
        guarantee of business success.
      </footer>
    </main>
  `;

  $("#language").onclick = () => {
    lang = lang === "en" ? "ar" : "en";
    localStorage.setItem("iv-lang", lang);
    render();
  };

  $("#idea-form").onsubmit = analyzeIdea;
  $("#chat-form").onsubmit = sendMessage;

  $("#login")?.addEventListener("click", () => authenticate(false));
  $("#signup")?.addEventListener("click", () => authenticate(true));
  $("#logout")?.addEventListener("click", logout);
}

async function authenticate(signup) {
  const status = $("#auth-status");

  if (!supabase) {
    status.textContent =
      "Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.";
    return;
  }

  const email = $("#email").value.trim();
  const password = $("#password").value;

  if (!email || password.length < 6) {
    status.textContent = "Enter a valid email and password.";
    return;
  }

  const result = signup
    ? await supabase.auth.signUp({ email, password })
    : await supabase.auth.signInWithPassword({ email, password });

  if (result.error) {
    status.textContent = result.error.message;
    return;
  }

  if (signup && !result.data.session) {
    status.textContent = "Check your email to confirm your account.";
    return;
  }

  user = result.data.user;
  render();
}

async function logout() {
  if (supabase) await supabase.auth.signOut();
  user = null;
  analysis = null;
  history = [];
  render();
}

async function postJson(path, body) {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || t("error"));
  }

  return data;
}

async function analyzeIdea(event) {
  event.preventDefault();

  if (!user) {
    $("#status").textContent = t("required");
    return;
  }

  const button = $("#analyze");
  button.disabled = true;
  button.textContent = "...";

  try {
    const data = await postJson("/api/analyze", {
      idea: $("#idea").value.trim(),
      audience: $("#audience").value.trim(),
      problem: $("#problem").value.trim(),
      businessModel: $("#model").value.trim(),
      language: lang
    });

    analysis = data.analysis;
    showAnalysis(analysis);
  } catch (error) {
    $("#status").textContent = error.message;
  } finally {
    button.disabled = false;
    button.textContent = t("analyze");
  }
}

function showAnalysis(a) {
  const list = values => (values || [])
    .map(x => `<li>${esc(typeof x === "string" ? x : x.title)}</li>`)
    .join("");

  const experiments = (a.experiments || []).map(x => `
    <article class="experiment">
      <h3>${esc(x.title)}</h3>
      <ul>${list(x.steps)}</ul>
      <p>${esc(x.cost)} · ${esc(x.successMetric)}</p>
    </article>
  `).join("");

  $("#result").innerHTML = `
    <div class="score">${Number(a.score)}/100</div>
    <p class="stage">${esc(a.stage)}</p>
    <h3>${esc(a.summary)}</h3>
    <p>${esc(a.verdict)}</p>

    <h3>${lang === "en" ? "Problem" : "المشكلة"}</h3>
    <p>${esc(a.problem)}</p>

    <h3>${lang === "en" ? "Target customer" : "العميل المستهدف"}</h3>
    <p>${esc(a.customer)}</p>

    <h3>${lang === "en" ? "Differentiation" : "التميّز"}</h3>
    <p>${esc(a.differentiation)}</p>

    <h3>${lang === "en" ? "Risks" : "المخاطر"}</h3>
    <ul>${list(a.risks)}</ul>

    <h3>${lang === "en" ? "Assumptions" : "الافتراضات"}</h3>
    <ul>${list(a.assumptions)}</ul>

    <h3>${lang === "en" ? "Experiments" : "التجارب"}</h3>
    ${experiments}

    <h3>${lang === "en" ? "Interview questions" : "أسئلة المقابلات"}</h3>
    <ul>${list(a.interviewQuestions)}</ul>

    <h3>${lang === "en" ? "Next steps" : "الخطوات التالية"}</h3>
    <ol>${list(a.nextSteps)}</ol>

    <p class="disclaimer">${esc(a.disclaimer)}</p>
    <button id="copy-report">Copy report</button>
  `;

  $("#copy-report").onclick = async () => {
    await navigator.clipboard.writeText(
      JSON.stringify(analysis, null, 2)
    );
  };
}

async function sendMessage(event) {
  event.preventDefault();

  if (!user) {
    alert(t("required"));
    return;
  }

  const input = $("#question");
  const message = input.value.trim();
  if (!message) return;

  history.push({ role: "user", text: message });
  input.value = "";
  drawChat();

  const button = $("#send");
  button.disabled = true;

  try {
    const data = await postJson("/api/chat", {
      message,
      language: lang,
      idea: $("#idea").value.trim(),
      analysis,
      history: history.slice(-8)
    });

    history.push({ role: "assistant", text: data.reply });
  } catch (error) {
    history.push({
      role: "assistant",
      text: `${t("error")} ${error.message}`
    });
  } finally {
    button.disabled = false;
    drawChat();
  }
}

function drawChat() {
  $("#chat-log").innerHTML = history.map(item => `
    <div class="message ${item.role}">
      <strong>${item.role === "user" ? "You" : t("advisor")}</strong>
      <p>${esc(item.text).replace(/\n/g, "<br>")}</p>
    </div>
  `).join("");
}

async function init() {
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    user = data.session?.user || null;

    supabase.auth.onAuthStateChange((_event, session) => {
      user = session?.user || null;
      render();
    });
  }

  render();
}

init();
