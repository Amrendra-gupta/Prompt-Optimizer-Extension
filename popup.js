document.addEventListener("DOMContentLoaded", () => {
  const chatWindow = document.getElementById("chatWindow");
  const userInput = document.getElementById("userInput");
  const sendButton = document.getElementById("sendButton");
  const clearBtn = document.getElementById("clearBtn");

  const API_ENDPOINT = "https://codebyam-prompt-optimizer.hf.space/optimize";
  const STORAGE_KEY = "prompt_optimizer_chat_history";

  function formatTextWithLineBreaks(text) {
    const escaped = text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
    return escaped.replace(/\n/g, "<br>");
  }

  function appendMessage(role, text, options = {}) {
    const { withCopy = false, isLoading = false } = options;

    const msgDiv = document.createElement("div");
    msgDiv.classList.add("message", role === "bot" ? "bot-message" : "user-message");

    const avatar = document.createElement("div");
    avatar.classList.add("avatar");
    avatar.textContent = role === "bot" ? "🤖" : "🧑";

    const bubble = document.createElement("div");
    bubble.classList.add("bubble");

    if (isLoading) {
      bubble.innerHTML = `<span class="loading-dots">✨ Optimizing your prompt<span>.</span><span>.</span><span>.</span></span>`;
      msgDiv.dataset.loading = "true";
    } else {
      bubble.innerHTML = formatTextWithLineBreaks(text);
    }

    msgDiv.appendChild(avatar);
    msgDiv.appendChild(bubble);

    if (withCopy) {
      const copyBtn = document.createElement("button");
      copyBtn.classList.add("copy-btn");
      copyBtn.textContent = "Copy";
      copyBtn.addEventListener("click", () => {
        navigator.clipboard.writeText(text);
        copyBtn.textContent = "Copied!";
        setTimeout(() => (copyBtn.textContent = "Copy"), 1500);
      });
      bubble.appendChild(document.createElement("br"));
      bubble.appendChild(copyBtn);
    }

    chatWindow.appendChild(msgDiv);
    chatWindow.scrollTop = chatWindow.scrollHeight;
  }

  function removeLoadingMessage() {
    const loadingMsg = chatWindow.querySelector('[data-loading="true"]');
    if (loadingMsg) chatWindow.removeChild(loadingMsg);
  }

  async function saveHistory() {
    const messages = [];
    chatWindow.querySelectorAll(".message").forEach((msg) => {
      const role = msg.classList.contains("user-message") ? "user" : "bot";
      const bubble = msg.querySelector(".bubble");
  
      if (!bubble) return;
  
      const bubbleClone = bubble.cloneNode(true);
  
      bubbleClone.querySelectorAll(".copy-btn").forEach((btn) => btn.remove());
      bubbleClone.querySelectorAll("br").forEach((br) => {
        if (br.nextElementSibling?.classList.contains("copy-btn")) br.remove();
      });
  
      const text = bubbleClone.innerText.trim();
      messages.push({ role, text });
    });
  
    try {
      await chrome.storage.local.set({ [STORAGE_KEY]: messages });
    } catch (err) {
      console.warn("⚠️ Failed to save chat history:", err);
    }
  }


  async function loadHistory() {
    try {
      const result = await chrome.storage.local.get(STORAGE_KEY);
      const messages = result[STORAGE_KEY] || [];
      messages.forEach((msg) =>
        appendMessage(msg.role, msg.text, { withCopy: msg.role === "bot" })
      );
    } catch (err) {
      console.warn("⚠️ Failed to load chat history:", err);
    }
  }

  clearBtn.addEventListener("click", async () => {
    await chrome.storage.local.remove(STORAGE_KEY);
    chatWindow.innerHTML = `
      <div class="message bot-message">
        <div class="avatar bot-avatar">🤖</div>
        <div class="bubble">Hi! I'm your Prompt Optimizer Bot. Paste your prompt below, and I’ll make it better for you.</div>
      </div>`;
  });

  async function handleSend() {
    const prompt = userInput.value.trim();
    if (!prompt) return;

    appendMessage("user", prompt);
    userInput.value = "";

    appendMessage("bot", "", { isLoading: true });
    await saveHistory();

    try {
      const response = await fetch(API_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input_prompt: prompt }),
      });

      removeLoadingMessage();

      if (!response.ok) throw new Error(`API Error: ${response.status} ${response.statusText}`);

      const data = await response.json();
      const optimized = data.optimized_text || data.result || data.output || null;

      if (optimized) {
        appendMessage("bot", optimized, { withCopy: true });
      } else {
        appendMessage("bot", "⚠️ The API responded successfully but didn’t return optimized text.");
      }

      await saveHistory();
    } catch (error) {
      console.error("Optimization failed:", error);
      removeLoadingMessage();
      appendMessage(
        "bot",
        `🚨 Connection error: ${error.message}\n\n💡 Tip: Make sure your optimization API is running and accessible.`
      );
      await saveHistory();
    }
  }

  sendButton.addEventListener("click", handleSend);
  userInput.addEventListener("input", () => {
    userInput.style.height = "auto";
    userInput.style.height = userInput.scrollHeight + "px";
  });
  userInput.addEventListener("keypress", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  });

  loadHistory();
});

