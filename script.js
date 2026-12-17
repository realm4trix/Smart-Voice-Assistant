const botButton = document.getElementById("botButton");
const statusText = document.getElementById("statusText");
const activityCaption = document.getElementById("activityCaption");
const chatLog = document.getElementById("chatLog");
const clearBtn = document.getElementById("clearBtn");
const antennaTip = document.getElementById("antennaTip");
const chips = document.querySelectorAll(".chip");

let currentState = "idle"; // idle | listening | speaking

// 1. Speech Recognition & Synthesis Setup
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;

if (SpeechRecognition) {
  recognition = new SpeechRecognition();
  recognition.lang = "en-IN";
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  recognition.onstart = () => {
    setBotState("listening", "LISTENING // SPEAK NOW", "Listening to your voice...");
  };

  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript;
    addMessage("user", transcript);
    handleCommand(transcript);
  };

  recognition.onerror = (event) => {
    setBotState("idle", "IDLE // TAP BOT TO SPEAK", `Mic notice: ${event.error}. Tap bot again.`);
  };

  recognition.onend = () => {
    if (currentState === "listening") {
      setBotState("idle", "IDLE // TAP BOT TO SPEAK", "Bot is chilling... click the character to talk");
    }
  };
} else {
  activityCaption.textContent = "Speech Recognition not supported in this browser. Use Chrome or Edge.";
}

// 2. State Controller
function setBotState(state, statusLabel, caption) {
  currentState = state;
  botButton.classList.remove("idle", "listening", "speaking", "look-left", "look-right", "happy-eyes");
  botButton.classList.add(state);
  statusText.textContent = statusLabel;
  if (caption) activityCaption.textContent = caption;
}

// 3. Random Idle Activities (Blinking, Looking Around, Antenna Pulse)
setInterval(() => {
  if (currentState !== "idle") return;
  botButton.classList.add("blink");
  setTimeout(() => botButton.classList.remove("blink"), 180);
}, 3200);

setInterval(() => {
  if (currentState !== "idle") return;

  const actions = [
    () => {
      botButton.classList.add("look-left");
      activityCaption.textContent = "Scanning left perimeter...";
      setTimeout(() => botButton.classList.remove("look-left"), 1400);
    },
    () => {
      botButton.classList.add("look-right");
      activityCaption.textContent = "Checking right sensors...";
      setTimeout(() => botButton.classList.remove("look-right"), 1400);
    },
    () => {
      botButton.classList.add("happy-eyes");
      activityCaption.textContent = "System optimal. Tap me anytime!";
      setTimeout(() => botButton.classList.remove("happy-eyes"), 1500);
    },
    () => {
      antennaTip.setAttribute("fill", "#00e5ff");
      activityCaption.textContent = "Antenna synced // Ready for command";
      setTimeout(() => antennaTip.setAttribute("fill", "#ff2a2a"), 1400);
    }
  ];

  const randomAction = actions[Math.floor(Math.random() * actions.length)];
  randomAction();
}, 4500);

// 4. Text-to-Speech Response
function speak(text) {
  addMessage("bot", text);

  if (!("speechSynthesis" in window)) {
    setBotState("idle", "IDLE // TAP BOT TO SPEAK");
    return;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = 1.02;
  utterance.pitch = 1.05;

  utterance.onstart = () => {
    setBotState("speaking", "SPEAKING // RESPONDING", "N-BOT is speaking...");
  };

  utterance.onend = () => {
    setBotState("idle", "IDLE // TAP BOT TO SPEAK", "Bot is chilling... click the character to talk");
  };

  window.speechSynthesis.speak(utterance);
}

// 5. Command Processor (Time, Date, Websites, Wikipedia)
async function handleCommand(rawText) {
  const cmd = rawText.toLowerCase().trim();

  if (cmd.includes("hello") || cmd.includes("hi") || cmd.includes("hey")) {
    speak("Hello! How can I assist you today?");
  } 
  else if (cmd.includes("time")) {
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    speak(`The current time is ${timeStr}.`);
  } 
  else if (cmd.includes("date") || cmd.includes("day")) {
    const today = new Date();
    const dateStr = today.toLocaleDateString("en-IN", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
    speak(`Today is ${dateStr}.`);
  } 
  else if (cmd.includes("open youtube")) {
    speak("Opening YouTube in a new tab.");
    window.open("https://www.youtube.com", "_blank");
  } 
  else if (cmd.includes("open google")) {
    speak("Opening Google.");
    window.open("https://www.google.com", "_blank");
  } 
  else if (cmd.includes("open github")) {
    speak("Opening GitHub.");
    window.open("https://github.com", "_blank");
  } 
  else if (cmd.startsWith("search ")) {
    const query = cmd.replace("search ", "").trim();
    speak(`Searching Google for ${query}.`);
    window.open(`https://www.google.com/search?q=${encodeURIComponent(query)}`, "_blank");
  } 
  else if (cmd.startsWith("who is") || cmd.startsWith("what is") || cmd.includes("wikipedia")) {
    const topic = cmd
      .replace("who is", "")
      .replace("what is", "")
      .replace("wikipedia", "")
      .replace("?", "")
      .trim();

    if (!topic) {
      speak("Please say a topic name after who is or what is.");
      return;
    }

    try {
      const res = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(topic)}`);
      if (!res.ok) throw new Error("Not found");
      const data = await res.json();
      const summary = data.extract ? data.extract.split(". ").slice(0, 2).join(". ") + "." : "No summary available.";
      speak(summary);
    } catch {
      speak(`I could not find a direct Wikipedia summary for ${topic}. Searching Google instead.`);
      window.open(`https://www.google.com/search?q=${encodeURIComponent(topic)}`, "_blank");
    }
  } 
  else {
    speak(`You said: ${rawText}. Searching the web for that.`);
    window.open(`https://www.google.com/search?q=${encodeURIComponent(rawText)}`, "_blank");
  }
}

// 6. UI Events
botButton.addEventListener("click", () => {
  if (!recognition) {
    speak("Browser speech recognition is unavailable. Try clicking the sample command buttons below.");
    return;
  }
  if (currentState === "listening") {
    recognition.stop();
  } else {
    window.speechSynthesis.cancel();
    recognition.start();
  }
});

chips.forEach((chip) => {
  chip.addEventListener("click", () => {
    const sample = chip.getAttribute("data-cmd");
    addMessage("user", sample);
    handleCommand(sample);
  });
});

clearBtn.addEventListener("click", () => {
  chatLog.innerHTML = "";
});

function addMessage(sender, text) {
  const div = document.createElement("div");
  div.className = `msg ${sender}`;
  div.innerHTML = `<span class="tag">${sender === "user" ? "[YOU]" : "[N-BOT]"}</span> ${text}`;
  chatLog.appendChild(div);
  chatLog.scrollTop = chatLog.scrollHeight;
}