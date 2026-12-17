const botButton = document.getElementById("botButton");
const statusText = document.getElementById("statusText");
const activityCaption = document.getElementById("activityCaption");
const chatLog = document.getElementById("chatLog");
const clearBtn = document.getElementById("clearBtn");
const antennaTip = document.getElementById("antennaTip");
const langSelect = document.getElementById("langSelect");
const chips = document.querySelectorAll(".chip");

let currentState = "idle"; // idle | listening | speaking
let activeLang = langSelect.value || "en-IN";

// Language -> Wikipedia subdomain map
const WIKI_LANG = {
  "en-IN": "en",
  "hi-IN": "hi",
  "bn-IN": "bn",
  "ta-IN": "ta",
  "te-IN": "te",
  "mr-IN": "mr"
};

// 1. Speech Recognition Setup
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;

if (SpeechRecognition) {
  recognition = new SpeechRecognition();
  recognition.lang = activeLang;
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  recognition.onstart = () => {
    setBotState("listening", "LISTENING", `Listening (${activeLang})... Speak now`);
  };

  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript.trim();
    if (!transcript) return;
    addMessage("user", transcript);
    handleCommand(transcript);
  };

  recognition.onerror = (event) => {
    const msg = event.error === "no-speech"
      ? "Awaaz nahi aayi. Dobara tap karke bolein."
      : `Mic issue (${event.error}). Tap bot again.`;
    setBotState("idle", "IDLE", msg);
  };

  recognition.onend = () => {
    if (currentState === "listening") {
      setBotState("idle", "IDLE", "Bot is chilling... click the character to talk");
    }
  };
} else {
  activityCaption.textContent = "Speech Recognition is not supported in this browser. Use Chrome or Edge.";
}

// Language switch handler
langSelect.addEventListener("change", () => {
  activeLang = langSelect.value;
  if (recognition) recognition.lang = activeLang;
  addMessage("bot", `Language switched to ${langSelect.options[langSelect.selectedIndex].text}.`);
});

// 2. State Controller
function setBotState(state, statusLabel, caption) {
  currentState = state;
  botButton.classList.remove("idle", "listening", "speaking", "look-left", "look-right", "happy-eyes");
  botButton.classList.add(state);
  statusText.textContent = statusLabel;
  if (caption) activityCaption.textContent = caption;
}

// 3. Random Idle Activities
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
    setBotState("idle", "IDLE", "Bot is chilling... click the character to talk");
    return;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = activeLang;
  utterance.rate = 1.0;
  utterance.pitch = 1.04;

  utterance.onstart = () => {
    setBotState("speaking", "SPEAKING", "N-BOT is speaking...");
  };

  utterance.onend = () => {
    setBotState("idle", "IDLE", "Bot is chilling... click the character to talk");
  };

  utterance.onerror = () => {
    setBotState("idle", "IDLE", "Bot is chilling... click the character to talk");
  };

  window.speechSynthesis.speak(utterance);
}

// 5. Simple Math Evaluator
function tryMath(text) {
  const cleaned = text
    .toLowerCase()
    .replace(/what is|calculate|solve|equals|equal to|kitna hoga|kitna hai|hisab/gi, "")
    .replace(/\b(plus|aur|jod|jodo)\b/g, "+")
    .replace(/\b(minus|ghata|ghatao)\b/g, "-")
    .replace(/\b(times|multiplied by|into|guna|x)\b/g, "*")
    .replace(/\b(divided by|over|bhag)\b/g, "/")
    .trim();

  if (/^[0-9+\-*/().\s]+$/.test(cleaned) && /[+\-*/]/.test(cleaned)) {
    try {
      const result = Function(`"use strict"; return (${cleaned})`)();
      if (typeof result === "number" && Number.isFinite(result)) {
        return activeLang === "hi-IN"
          ? `${cleaned.trim()} ka jawab ${result} hai.`
          : `${cleaned.trim()} is ${result}.`;
      }
    } catch {
      return null;
    }
  }
  return null;
}

// 6. Multi-language Wikipedia Lookup (tries selected language first, then English fallback)
async function fetchWikipediaSummary(query) {
  const cleanTopic = query
    .replace(/\b(who is|what is|what was|where is|tell me about|explain|define|wikipedia|search for|about|kaun hai|kya hai|ke bare mein batao|batao)\b/gi, "")
    .replace(/[?!.]/g, "")
    .trim();

  if (!cleanTopic) return null;

  const preferredWiki = WIKI_LANG[activeLang] || "en";
  const langsToTry = preferredWiki === "en" ? ["en"] : [preferredWiki, "en"];

  for (const code of langsToTry) {
    try {
      // Direct summary
      let res = await fetch(`https://${code}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(cleanTopic)}`);
      if (res.ok) {
        const data = await res.json();
        if (data.extract && data.type !== "disambiguation") {
          return data.extract.split(/\. |। /).slice(0, 2).join(". ").replace(/\.*$/, "") + ".";
        }
      }

      // OpenSearch fallback
      const searchUrl = `https://${code}.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(cleanTopic)}&limit=1&namespace=0&format=json&origin=*`;
      const searchRes = await fetch(searchUrl);
      if (searchRes.ok) {
        const searchData = await searchRes.json();
        const bestTitle = searchData[1] && searchData[1][0];
        if (bestTitle) {
          res = await fetch(`https://${code}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(bestTitle)}`);
          if (res.ok) {
            const data = await res.json();
            if (data.extract) {
              return data.extract.split(/\. |। /).slice(0, 2).join(". ").replace(/\.*$/, "") + ".";
            }
          }
        }
      }
    } catch {
      continue;
    }
  }

  return null;
}

// 7. Command Processor (EN / HI / Hinglish + All Languages Wikipedia)
async function handleCommand(rawText) {
  const cmd = rawText.toLowerCase().trim();
  setBotState("speaking", "THINKING", "Checking answer...");

  // Greetings
  if (/^(hi|hello|hey|namaste|नमस्ते|हेलो|हाय|nomoshkar|vanakkam|good morning|good afternoon|good evening)\b/i.test(cmd)) {
    const reply = activeLang === "hi-IN"
      ? "Namaste! Main N-BOT hoon. Aap mujhse time, date, math, joke, ya Wikipedia se kuch bhi pooch sakte hain."
      : "Hello! Ask me a question, check the time or date, do math, or tell me to open a website.";
    speak(reply);
    return;
  }

  // Bot identity
  if (/(who are you|your name|kya kar sakte|tum kaun ho|तुम कौन हो|तुम्हारा नाम)/i.test(cmd)) {
    const reply = activeLang === "hi-IN"
      ? "Main N-BOT hoon, aapka multi-language voice assistant. Main Wikipedia se jawab de sakta hoon, time, date, math, aur website open kar sakta hoon."
      : "I am N-BOT, your multi-language browser voice assistant. I can answer from Wikipedia, tell time and date, do math, tell jokes, and open websites when asked.";
    speak(reply);
    return;
  }

  // Time
  if (/(time|samay|waqt|kitne baje|समय|वक्त|कितने बजे|কয়টা বাজে|நேரம்|సమయం|वेळ)/i.test(cmd)) {
    const now = new Date();
    const timeStr = now.toLocaleTimeString(activeLang, { hour: "2-digit", minute: "2-digit" });
    speak(activeLang === "hi-IN" ? `Abhi samay ${timeStr} ho raha hai.` : `The current time is ${timeStr}.`);
    return;
  }

  // Date / Day
  if (/(date|today|day|tareekh|aaj kya din|तारीख|आज की तारीख|आज कौन सा दिन|তারিখ|தேதி|తేదీ)/i.test(cmd)) {
    const today = new Date();
    const dateStr = today.toLocaleDateString(activeLang, {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric"
    });
    speak(activeLang === "hi-IN" ? `Aaj ${dateStr} hai.` : `Today is ${dateStr}.`);
    return;
  }

  // Jokes
  if (/(joke|chutkula|जोक|चुटकुला|funny)/i.test(cmd)) {
    const enJokes = [
      "Why did the programmer quit his job? Because he didn't get arrays.",
      "Why do computer scientists prefer dark mode? Because light attracts bugs!",
      "Why was the JavaScript developer sad? Because he didn't know how to null his feelings."
    ];
    const hiJokes = [
      "Teacher: Exam mein itna kam number kyun aaye? Student: Kyunki sawal bahut zyada the aur jawab bahut kam!",
      "Programmer apni wife se: Bazaar se 1 litre doodh le aao, agar ande milein toh 6 le aana. Woh 6 litre doodh le aaya!"
    ];
    const pool = activeLang === "hi-IN" ? hiJokes : enJokes;
    speak(pool[Math.floor(Math.random() * pool.length)]);
    return;
  }

  // Explicit Website Open Commands ONLY
  if (/(open youtube|youtube kholo|यूट्यूब खोलो)/i.test(cmd)) {
    speak(activeLang === "hi-IN" ? "YouTube khol raha hoon." : "Opening YouTube.");
    window.open("https://www.youtube.com", "_blank", "noopener,noreferrer");
    return;
  }

  if (/(open google|google kholo|गूगल खोलो)/i.test(cmd)) {
    speak(activeLang === "hi-IN" ? "Google khol raha hoon." : "Opening Google.");
    window.open("https://www.google.com", "_blank", "noopener,noreferrer");
    return;
  }

  if (/(open github|github kholo|गिटहब खोलो)/i.test(cmd)) {
    speak(activeLang === "hi-IN" ? "GitHub khol raha hoon." : "Opening GitHub.");
    window.open("https://github.com", "_blank", "noopener,noreferrer");
    return;
  }

  // Explicit Search Command ONLY
  if (/^(search|google|khojo|सर्च|गूगल पर खोजो)\s+/i.test(cmd)) {
    const query = cmd.replace(/^(search for|search|google search|google|khojo|सर्च|गूगल पर खोजो)\s+/i, "").trim();
    if (query) {
      speak(activeLang === "hi-IN" ? `${query} ke liye Google search khol raha hoon.` : `Opening Google search results for ${query}.`);
      window.open(`https://www.google.com/search?q=${encodeURIComponent(query)}`, "_blank", "noopener,noreferrer");
      return;
    }
  }

  // Basic Math
  const mathAnswer = tryMath(cmd);
  if (mathAnswer) {
    speak(mathAnswer);
    return;
  }

  // Multi-language Wikipedia Lookup (NO unexpected new tabs!)
  const wikiAnswer = await fetchWikipediaSummary(rawText);
  if (wikiAnswer) {
    speak(wikiAnswer);
    return;
  }

  // Honest fallback
  const fallback = activeLang === "hi-IN"
    ? `Maine "${rawText}" suna, lekin iska direct jawab Wikipedia par nahi mila. Agar Google par dekhna hai toh boliye: search ${rawText}`
    : `I heard "${rawText}", but I couldn't find a direct answer on Wikipedia. Say "search ${rawText}" to open Google.`;
  speak(fallback);
}

// 8. UI Events
botButton.addEventListener("click", () => {
  if (!recognition) {
    speak("Browser speech recognition is unavailable. Try clicking the sample command buttons below.");
    return;
  }
  if (currentState === "listening") {
    recognition.stop();
  } else {
    window.speechSynthesis.cancel();
    recognition.lang = activeLang;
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
