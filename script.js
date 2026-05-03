const chatDiv = document.getElementById("chat");
const input = document.getElementById("userInput");
const model = "nvidia/nemotron-nano-12b-v2-vl:free";
const imageInput = document.getElementById("imageInput");
const imagePreview = document.getElementById("imagePreview");
const previewImg = document.getElementById("previewImg");

let messages = [];

// Predefined input patterns
const predefinedResponses = {
  "hello": "Hi there! How can I help you today?",
  "hi": "Hello! What can I assist you with?",
  "hey": "Hey! How can I help you?",
  "help": "I can answer questions, analyze images, and much more! Just type your question.",
  "bye": "Goodbye! Have a great day! ",
  "goodbye": "Goodbye! Feel free to come back anytime!",
  "thanks": "You're welcome! Let me know if you need anything else. ",
  "thank you": "You're welcome! Happy to help!",
  "who are you": "I'm an AI Chatbot powered by NVIDIA Nemotron. I'm here to assist you!",
  "what can you do": "I can answer your questions, help with analysis, and even understand images you send me!",
  "how are you": "I'm doing great and ready to help you! What's on your mind?"
};

function setApiKey() {
  const key = prompt("Enter your OpenRouter API Key:");
  if (key) {
    localStorage.setItem("openrouter_api_key", key);
    alert("API Key saved!");
  }
}

function clearChat() {
  messages = [];
  chatDiv.innerHTML = "";
}

function attachImage() {
  imageInput.click();
}

function removeImage() {
  imageInput.value = '';
  imagePreview.classList.add('hidden');
}

imageInput.addEventListener('change', function(e) {
  const file = e.target.files[0];
  if (file) {
    const reader = new FileReader();
    reader.onload = function(e) {
      previewImg.src = e.target.result;
      imagePreview.classList.remove('hidden');
    };
    reader.readAsDataURL(file);
  }
});

function addMessage(content, sender) {
  const div = document.createElement("div");
  div.className = sender === "user" ? "text-right" : "text-left";

  const messageDiv = document.createElement("div");
  messageDiv.className = `inline-block px-4 py-3 rounded-2xl max-w-[80%] ${
    sender === "user"
      ? "bg-gradient-to-r from-cyan-500 to-teal-500 text-slate-900 font-medium shadow-lg shadow-cyan-500/25"
      : "bg-slate-700/80 text-slate-100 border border-slate-600/50"
  }`;

  if (typeof content === 'object' && content.text) {
    messageDiv.innerHTML = content.text;
  } else {
    messageDiv.innerHTML = content;
  }

  if (typeof content === 'object' && content.image) {
    const img = document.createElement("img");
    img.src = content.image;
    img.className = "max-w-full max-h-32 rounded mt-2";
    messageDiv.appendChild(img);
  }

  div.appendChild(messageDiv);
  chatDiv.appendChild(div);
  chatDiv.scrollTop = chatDiv.scrollHeight;
}

async function sendMessage() {
  const text = input.value.trim();
  const file = imageInput.files[0];
  if (!text && !file) return;

  let finalText = text;
  if (!text && file) {
    finalText = "What's in this image?";
  }

  // Check predefined patterns first (before API call)
  const lowerText = finalText.toLowerCase().trim();
  if (!file && predefinedResponses[lowerText]) {
    addMessage({ text: text }, "user");
    input.value = "";
    setTimeout(() => {
      addMessage(predefinedResponses[lowerText], "bot");
    }, 300); // small delay for natural feel
    return;
  }

  // Prepare content for display
  const displayContent = { text: finalText };
  if (file) {
    displayContent.image = previewImg.src;
  }

  addMessage(displayContent, "user");
  input.value = "";
  imageInput.value = "";
  imagePreview.classList.add('hidden');

  const apiKey = localStorage.getItem("openrouter_api_key");
  if (!apiKey) {
    alert("Please set API key first!");
    return;
  }

  // Prepare content for API
  let content = [];
  if (finalText) {
    content.push({ type: "text", text: finalText });
  }
  if (file) {
    const reader = new FileReader();
    reader.onload = function(e) {
      const base64 = e.target.result.split(',')[1];
      content.push({
        type: "image_url",
        image_url: { url: `data:${file.type};base64,${base64}` }
      });
      sendToAPI(content, apiKey);
    };
    reader.readAsDataURL(file);
  } else {
    sendToAPI(content, apiKey);
  }
}

async function sendToAPI(content, apiKey) {
  messages.push({ role: "user", content: content });

  const loadingDiv = document.createElement("div");
  loadingDiv.className = "text-left";
  loadingDiv.innerHTML = '<div class="inline-block px-4 py-3 rounded-2xl bg-slate-700/80 border border-slate-600/50 text-slate-400 animate-pulse">Typing...</div>';
  chatDiv.appendChild(loadingDiv);
  chatDiv.scrollTop = chatDiv.scrollHeight;

  try {
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: model,
        messages: messages
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`API Error ${response.status}: ${errorText}`);
    }

    const data = await response.json();
    chatDiv.removeChild(loadingDiv);

    const reply = data.choices?.[0]?.message?.content || "No response";
    addMessage(reply, "bot");
    messages.push({ role: "assistant", content: reply });

  } catch (err) {
    chatDiv.removeChild(loadingDiv);
    addMessage("Error: " + err.message, "bot");
  }
}

input.addEventListener("keypress", function(e) {
  if (e.key === "Enter") sendMessage();
});

// Prompt for API key on load if not set
setTimeout(() => {
  if (!localStorage.getItem("openrouter_api_key")) {
    if (confirm("No API key found. Set one now?")) setApiKey();
  }
}, 500);
