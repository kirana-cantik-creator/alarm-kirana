const STORAGE_KEY = "kirana_alarms_v1";
const DAY_LABELS = {
  1: "Sen",
  2: "Sel",
  3: "Rab",
  4: "Kam",
  5: "Jum",
  6: "Sab",
  0: "Min",
};

const liveClockEl = document.getElementById("live-clock");
const liveDateEl = document.getElementById("live-date");
const alarmForm = document.getElementById("alarm-form");
const alarmTimeInput = document.getElementById("alarm-time");
const alarmLabelInput = document.getElementById("alarm-label");
const alarmToneSelect = document.getElementById("alarm-tone");
const snoozeMinutesSelect = document.getElementById("snooze-minutes");
const daysSelector = document.getElementById("days-selector");
const previewSoundBtn = document.getElementById("preview-sound-btn");
const alarmListEl = document.getElementById("alarm-list");
const alarmCountEl = document.getElementById("alarm-count");

const ringModal = document.getElementById("ring-modal");
const ringTimeEl = document.getElementById("ring-time");
const ringTitleEl = document.getElementById("ring-title");
const ringMessageEl = document.getElementById("ring-message");
const snoozeBtn = document.getElementById("snooze-btn");
const dismissBtn = document.getElementById("dismiss-btn");

let alarms = loadAlarms();
let selectedDays = new Set();
let activeRingingAlarm = null;
let ringIntervalId = null;
let audioCtx = null;

function loadAlarms() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveAlarms() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(alarms));
}

function pad2(n) {
  return String(n).padStart(2, "0");
}

function updateClock() {
  const now = new Date();
  liveClockEl.textContent = `${pad2(now.getHours())}:${pad2(now.getMinutes())}:${pad2(now.getSeconds())}`;
  liveDateEl.textContent = now.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  checkAlarms(now);
}

function formatDays(days) {
  if (!days || days.length === 0) return "Sekali bunyi";
  if (days.length === 7) return "Setiap hari";
  const order = [1, 2, 3, 4, 5, 6, 0];
  return order
    .filter((d) => days.includes(d))
    .map((d) => DAY_LABELS[d])
    .join(", ");
}

function formatToneLabel(tone) {
  if (tone === "kirana-voice") return "Sapaan Kirana";
  if (tone === "pulse") return "Nada Ritmis";
  return "Nada Lembut";
}

function renderAlarms() {
  alarmCountEl.textContent = `${alarms.length} Alarm`;

  if (alarms.length === 0) {
    alarmListEl.innerHTML = `<p class="empty-state">Belum ada alarm tersimpan. Tambahkan alarm pertama kamu di atas.</p>`;
    return;
  }

  const sorted = [...alarms].sort((a, b) => a.time.localeCompare(b.time));
  alarmListEl.innerHTML = sorted
    .map(
      (alarm) => `
      <div class="alarm-item ${alarm.enabled ? "" : "disabled"}" data-id="${alarm.id}">
        <div>
          <div class="alarm-time">${alarm.time}</div>
          <div class="alarm-meta">
            ${escapeHtml(alarm.label || "Alarm Kirana")} · ${formatDays(alarm.days)} · ${formatToneLabel(alarm.tone)} · Snooze ${alarm.snoozeMinutes}m
          </div>
        </div>
        <div class="alarm-controls">
          <button type="button" class="toggle-btn ${alarm.enabled ? "active" : ""}" data-action="toggle" data-id="${alarm.id}">
            ${alarm.enabled ? "Aktif" : "Mati"}
          </button>
          <button type="button" class="delete-btn" data-action="delete" data-id="${alarm.id}">
            Hapus
          </button>
        </div>
      </div>
    `
    )
    .join("");
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function ensureAudioContext() {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === "suspended") {
    audioCtx.resume();
  }
}

function playTone(tone) {
  ensureAudioContext();
  if (!audioCtx) return;

  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();

  if (tone === "pulse") {
    osc.type = "triangle";
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.setValueAtTime(880, now + 0.18);
  } else {
    osc.type = "sine";
    osc.frequency.setValueAtTime(523.25, now); // C5
    osc.frequency.setValueAtTime(659.25, now + 0.22); // E5
  }

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(0.18, now + 0.04);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

  osc.connect(gain);
  gain.connect(audioCtx.destination);

  osc.start(now);
  osc.stop(now + 0.58);
}

function speakKirana(label) {
  playTone("chime");
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
    const text = `Halo, ini Kirana. Waktunya ${label || "memulai aktivitasmu"}.`;
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "id-ID";
    utter.rate = 1.0;
    window.speechSynthesis.speak(utter);
  }
}

function triggerAlarmSound(alarm) {
  if (alarm.tone === "kirana-voice") {
    speakKirana(alarm.label);
  } else {
    playTone(alarm.tone);
  }
}

function checkAlarms(now) {
  if (activeRingingAlarm) return;

  const currentHHMM = `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
  const currentDay = now.getDay();
  const minuteKey = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())} ${currentHHMM}`;

  for (const alarm of alarms) {
    if (!alarm.enabled) continue;
    if (alarm.time !== currentHHMM) continue;
    if (alarm.lastTriggeredKey === minuteKey) continue;

    const hasRecurringDays = Array.isArray(alarm.days) && alarm.days.length > 0;
    if (hasRecurringDays && !alarm.days.includes(currentDay)) continue;

    alarm.lastTriggeredKey = minuteKey;
    if (!hasRecurringDays) {
      alarm.enabled = false;
    }
    saveAlarms();
    renderAlarms();
    openRingModal(alarm);
    break;
  }
}

function openRingModal(alarm) {
  activeRingingAlarm = alarm;
  ringTimeEl.textContent = alarm.time;
  ringTitleEl.textContent = alarm.label || "Alarm Kirana";
  ringMessageEl.textContent =
    alarm.tone === "kirana-voice"
      ? "Kirana menyapa: waktunya bangun dan beraktivitas!"
      : "Alarm sedang berbunyi.";
  ringModal.classList.remove("hidden");

  triggerAlarmSound(alarm);
  ringIntervalId = setInterval(() => {
    if (activeRingingAlarm) {
      triggerAlarmSound(activeRingingAlarm);
    }
  }, 4500);
}

function stopRinging() {
  activeRingingAlarm = null;
  ringModal.classList.add("hidden");
  if (ringIntervalId) {
    clearInterval(ringIntervalId);
    ringIntervalId = null;
  }
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

daysSelector.addEventListener("click", (e) => {
  const btn = e.target.closest(".day-btn");
  if (!btn) return;
  const day = Number(btn.dataset.day);
  if (selectedDays.has(day)) {
    selectedDays.delete(day);
    btn.classList.remove("active");
  } else {
    selectedDays.add(day);
    btn.classList.add("active");
  }
});

previewSoundBtn.addEventListener("click", () => {
  const tone = alarmToneSelect.value;
  const label = alarmLabelInput.value.trim();
  if (tone === "kirana-voice") {
    speakKirana(label);
  } else {
    playTone(tone);
  }
});

alarmForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const timeVal = alarmTimeInput.value;
  if (!timeVal) return;

  const newAlarm = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    time: timeVal,
    label: alarmLabelInput.value.trim(),
    tone: alarmToneSelect.value,
    snoozeMinutes: Number(snoozeMinutesSelect.value) || 5,
    days: Array.from(selectedDays),
    enabled: true,
    lastTriggeredKey: null,
  };

  alarms.push(newAlarm);
  saveAlarms();
  renderAlarms();

  alarmForm.reset();
  alarmTimeInput.value = timeVal;
  selectedDays.clear();
  daysSelector.querySelectorAll(".day-btn").forEach((b) => b.classList.remove("active"));
});

alarmListEl.addEventListener("click", (e) => {
  const target = e.target.closest("button[data-action]");
  if (!target) return;
  const id = target.dataset.id;
  const action = target.dataset.action;

  if (action === "toggle") {
    const alarm = alarms.find((a) => a.id === id);
    if (alarm) {
      alarm.enabled = !alarm.enabled;
      saveAlarms();
      renderAlarms();
    }
  } else if (action === "delete") {
    alarms = alarms.filter((a) => a.id !== id);
    saveAlarms();
    renderAlarms();
  }
});

snoozeBtn.addEventListener("click", () => {
  if (!activeRingingAlarm) return;
  const snoozeMins = activeRingingAlarm.snoozeMinutes || 5;
  const labelText = activeRingingAlarm.label
    ? `${activeRingingAlarm.label} (Snooze)`
    : "Snooze Kirana";
  const toneVal = activeRingingAlarm.tone || "chime";

  const now = new Date();
  now.setMinutes(now.getMinutes() + snoozeMins);
  const snoozeTime = `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;

  alarms.push({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    time: snoozeTime,
    label: labelText,
    tone: toneVal,
    snoozeMinutes: snoozeMins,
    days: [],
    enabled: true,
    lastTriggeredKey: null,
  });

  saveAlarms();
  renderAlarms();
  stopRinging();
});

dismissBtn.addEventListener("click", () => {
  stopRinging();
});

// Inisialisasi jam default & render awal
const defaultNext = new Date(Date.now() + 60 * 1000);
alarmTimeInput.value = `${pad2(defaultNext.getHours())}:${pad2(defaultNext.getMinutes())}`;
renderAlarms();
updateClock();
setInterval(updateClock, 1000);
