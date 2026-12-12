"use strict";

const lessons = window.LESSONS;
const sources = window.SOURCES;
const byId = (id) => document.getElementById(id);
const STORAGE_KEY = "sori-shadowing-progress-v1";
const DEFAULT_RECORD_STATUS = "Tiến độ và bản ghi được lưu trong trình duyệt này.";
const icons = {
  play: '<path fill="currentColor" stroke="none" d="M8 4.8a1 1 0 0 1 1.52-.85l11 7.2a1 1 0 0 1 0 1.7l-11 7.2A1 1 0 0 1 8 19.2Z"/>',
  pause: '<path d="M9 5v14M15 5v14" stroke-width="3"/>',
  prev: '<path d="M6 5v14m12-13-8 6 8 6z"/>',
  next: '<path d="M18 5v14M6 6l8 6-8 6z"/>',
  eye: '<path d="M2 12s3.8-6 10-6 10 6 10 6-3.8 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="2.5"/>',
  hidden: '<path d="m3 3 18 18m-9-15c6.2 0 10 6 10 6a16 16 0 0 1-3 3.3m-3.2 1.9a11 11 0 0 1-3.8.8C5.8 18 2 12 2 12a17 17 0 0 1 4-4"/>',
  mic: '<rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11v1a7 7 0 0 0 14 0v-1m-7 8v3m-3 0h6"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>',
  check: '<path d="m5 12 4 4L19 6"/>'
};
function icon(name) {
  return '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">' + icons[name] + "</svg>";
}

function element(tag, className, label) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (typeof label === "string") node.textContent = label;
  return node;
}

function iconAndLabel(button, name, label) {
  button.innerHTML = name ? icon(name) : "";
  button.append(document.createTextNode(label));
}

function iconButton(button, name, label) {
  button.innerHTML = icon(name);
  button.setAttribute("aria-label", label);
  button.title = label;
}

function loadProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
    const validDays = Array.isArray(saved.completed)
      ? saved.completed.filter((day) => Number.isInteger(day) && day >= 0 && day < lessons.length)
      : [];
    return {
      day: Number.isInteger(saved.day) && saved.day >= 0 && saved.day < lessons.length ? saved.day : 0,
      completed: new Set(validDays),
      rate: Array.from(byId("rate").options).some((option) => option.value === saved.rate) ? saved.rate : "1",
      repeat: Array.from(byId("repeat").options).some((option) => option.value === saved.repeat) ? saved.repeat : "1",
      concealed: saved.concealed === true
    };
  } catch {
    return {day: 0, completed: new Set(), rate: "1", repeat: "1", concealed: false};
  }
}

const state = loadProgress();
let week = Math.floor(state.day / 7);
let lineIndex = 0;
let audioMode = null;
let playing = false;
let repeatsPlayed = 0;
let sequence = 0;
let waitForRepeat;
let lineElements = [];
const sample = new Audio();
sample.preload = "none";
const recording = byId("recording");

function saveProgress() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({...state, completed: [...state.completed]}));
    return true;
  } catch {
    return false;
  }
}

function renderCurriculum() {
  const list = byId("lesson-list");
  const focusedDay = list.contains(document.activeElement) ? document.activeElement.dataset.day : undefined;
  list.start = week * 7 + 1;
  list.replaceChildren();
  byId("week-one").setAttribute("aria-pressed", String(week === 0));
  byId("week-two").setAttribute("aria-pressed", String(week === 1));
  lessons.slice(week * 7, week * 7 + 7).forEach((lesson, index) => {
    const day = week * 7 + index;
    const item = element("li");
    const button = element("button", "lesson-link");
    button.type = "button";
    button.dataset.day = day;
    button.setAttribute("aria-label", "Ngày " + (day + 1) + ", " + lesson.title + (state.completed.has(day) ? ", đã hoàn thành" : ""));
    if (day === state.day) button.setAttribute("aria-current", "true");
    const label = element("span", "lesson-label");
    label.append(element("strong", "", lesson.title), element("small", "", lesson.category));
    button.append(element("span", "lesson-number", String(day + 1).padStart(2, "0")), label);
    if (state.completed.has(day)) {
      const done = element("span", "done-check");
      done.innerHTML = icon("check");
      button.append(done);
    }
    button.addEventListener("click", () => openDay(day, true));
    item.append(button);
    list.append(item);
    if (String(day) === focusedDay) button.focus({preventScroll: true});
  });
  byId("progress").value = state.completed.size;
  byId("progress-label").textContent = state.completed.size + " / " + lessons.length;
}

function renderTranscript() {
  byId("transcript").setAttribute("aria-pressed", String(state.concealed));
  iconAndLabel(byId("transcript"), state.concealed ? "hidden" : "eye", state.concealed ? "Hiện lời thoại" : "Ẩn lời thoại");
  lineElements.forEach(({text, concealed}) => {
    text.hidden = state.concealed;
    concealed.hidden = !state.concealed;
  });
}

function renderLines() {
  const list = byId("dialogue");
  const lesson = lessons[state.day];
  list.replaceChildren();
  lineElements = lesson.lines.map(([korean, vietnamese], index) => {
    const row = element("li", "line");
    const group = element("div");
    const text = element("div");
    const speaker = element("span", "line-speaker", lesson.speakers[index % 2]);
    speaker.lang = "ko";
    const line = element("p", "line-ko", korean);
    line.lang = "ko";
    text.append(speaker, line, element("p", "line-vi", vietnamese));
    const concealed = element("p", "concealed", "Lời thoại đang ẩn");
    group.append(text, concealed);
    const trigger = element("button", "icon-button");
    trigger.type = "button";
    trigger.addEventListener("click", () => {
      if (audioMode === "line" && lineIndex === index) {
        togglePlayback();
      } else {
        startPlayback("line", index);
      }
    });
    row.append(element("span", "line-index", String(index + 1).padStart(2, "0")), group, trigger);
    list.append(row);
    return {row, text, concealed, trigger};
  });
  renderTranscript();
}

function refreshPlayer(status) {
  const mainLabel = playing ? "Tạm dừng" : audioMode ? "Tiếp tục phát" : "Phát câu";
  iconButton(byId("play"), playing ? "pause" : "play", mainLabel);
  byId("line-counter").textContent = "Câu " + (lineIndex + 1) + " / " + lineElements.length;
  byId("previous").disabled = lineIndex === 0;
  byId("next").disabled = lineIndex === lineElements.length - 1;
  byId("play-all").setAttribute("aria-pressed", String(audioMode === "all"));
  byId("play-all").textContent = audioMode === "all" ? "Dừng cả bài" : "Nghe cả bài";
  if (status) byId("player-status").textContent = status;
  lineElements.forEach(({row, trigger}, index) => {
    const selected = lineIndex === index;
    const active = selected && audioMode === "line";
    row.classList.toggle("active", selected);
    if (selected) row.setAttribute("aria-current", "true");
    else row.removeAttribute("aria-current");
    const label = active ? (playing ? "Tạm dừng câu " : "Tiếp tục câu ") : "Phát câu ";
    iconButton(trigger, active && playing ? "pause" : "play", label + (index + 1));
  });
}

function stopSample() {
  sequence += 1;
  clearTimeout(waitForRepeat);
  sample.pause();
  sample.onended = null;
  playing = false;
  audioMode = null;
}

function playCurrent(restart) {
  const currentSequence = ++sequence;
  clearTimeout(waitForRepeat);
  if (restart) {
    sample.pause();
    sample.src = "./audio/" + String(state.day + 1).padStart(2, "0") + "-" + (lineIndex + 1) + ".mp3";
  }
  if (!recording.hidden) recording.pause();
  sample.playbackRate = Number(state.rate);
  sample.preservesPitch = true;
  playing = true;
  refreshPlayer(restart ? "Đang tải âm thanh…" : "Đang phát");
  sample.onended = () => {
    if (currentSequence !== sequence || !playing) return;
    repeatsPlayed += 1;
    const loop = audioMode === "line" && state.repeat === "loop";
    const target = state.repeat === "loop" ? 1 : Number(state.repeat);
    if (loop || repeatsPlayed < target) {
      refreshPlayer("Chờ lặp lại…");
      waitForRepeat = setTimeout(() => playCurrent(true), 650);
      return;
    }
    if (audioMode === "all" && (lineIndex < lineElements.length - 1 || state.repeat === "loop")) {
      lineIndex = (lineIndex + 1) % lineElements.length;
      repeatsPlayed = 0;
      playCurrent(true);
    } else {
      stopSample();
      refreshPlayer("Đã phát xong");
    }
  };
  sample.play().then(() => {
    if (sequence !== currentSequence) return;
    const count = Number(state.repeat);
    let progress = "";
    if (count > 1) progress = " · Lượt " + (repeatsPlayed + 1) + "/" + count;
    if (state.repeat === "loop") progress = audioMode === "all" ? " · Lặp cả bài" : " · Lặp câu";
    refreshPlayer("Đang phát" + progress);
  }).catch(() => {
    if (sequence !== currentSequence) return;
    stopSample();
    refreshPlayer("Không phát được. Vui lòng thử lại.");
  });
}

function startPlayback(mode, index) {
  stopSample();
  audioMode = mode;
  lineIndex = index;
  repeatsPlayed = 0;
  playCurrent(true);
}

function togglePlayback() {
  if (!audioMode) {
    startPlayback("line", lineIndex);
  } else if (playing) {
    sequence += 1;
    clearTimeout(waitForRepeat);
    sample.pause();
    playing = false;
    refreshPlayer("Đang tạm dừng");
  } else {
    playCurrent(sample.ended);
  }
}

function changeLine(index) {
  if (index < 0 || index >= lineElements.length) return;
  if (playing) {
    startPlayback(audioMode, index);
  } else {
    stopSample();
    lineIndex = index;
    refreshPlayer("Sẵn sàng phát");
  }
}

function renderCompletion() {
  const done = state.completed.has(state.day);
  byId("complete").setAttribute("aria-pressed", String(done));
  iconAndLabel(byId("complete"), done ? "check" : "", done ? "Đã hoàn thành" : "Đánh dấu hoàn thành");
  byId("next-day").hidden = state.day === lessons.length - 1;
}

function openDay(day, scroll) {
  if (capturePhase !== "idle") {
    byId("record-status").textContent = "Hãy kết thúc ghi âm trước khi chuyển bài.";
    byId("record").focus();
    return;
  }
  stopSample();
  state.day = day;
  lineIndex = 0;
  week = Math.floor(day / 7);
  saveProgress();
  const lesson = lessons[day];
  const fields = {
    "day-tag": "Ngày " + String(day + 1).padStart(2, "0"),
    register: lesson.register,
    "lesson-title": lesson.title,
    "lesson-ko": lesson.ko,
    context: lesson.context,
    focus: lesson.focus,
    sound: lesson.sound,
    tip: lesson.tip,
    expression: lesson.expression,
    meaning: lesson.meaning,
    task: lesson.task
  };
  Object.entries(fields).forEach(([id, value]) => { byId(id).textContent = value; });
  renderCurriculum();
  renderLines();
  refreshPlayer("Sẵn sàng phát");
  renderCompletion();
  showSavedRecording(day);
  if (scroll) {
    byId("practice").scrollIntoView({block: "start"});
    byId("lesson-title").focus({preventScroll: true});
  }
}

let databasePromise;
const memoryRecordings = new Map();
let recordingURL;
let recordingView = 0;
let capturePhase = "idle";
let capture;
let timer;
let startedAt;

function database() {
  if (!databasePromise) {
    databasePromise = new Promise((resolve, reject) => {
      const request = indexedDB.open("sori-shadowing-recordings", 1);
      request.onupgradeneeded = () => request.result.createObjectStore("days");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error("Recording storage is busy"));
    });
  }
  return databasePromise;
}

async function recordingTransaction(mode, operation) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction("days", mode);
    const request = operation(transaction.objectStore("days"));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = () => reject(transaction.error);
    transaction.onerror = () => reject(transaction.error);
  });
}

function displayRecording(blob) {
  recording.pause();
  recording.removeAttribute("src");
  if (recordingURL) URL.revokeObjectURL(recordingURL);
  recordingURL = blob?.size ? URL.createObjectURL(blob) : undefined;
  if (recordingURL) recording.src = recordingURL;
  else recording.load();
  recording.hidden = !recordingURL;
  byId("delete-recording").hidden = !recordingURL;
}

async function showSavedRecording(day) {
  const view = ++recordingView;
  displayRecording();
  byId("record-status").textContent = DEFAULT_RECORD_STATUS;
  try {
    const blob = memoryRecordings.get(day) || await recordingTransaction("readonly", (store) => store.get(day));
    if (view !== recordingView) return;
    if (blob) {
      displayRecording(blob);
      byId("record-status").textContent = "Bạn có thể nghe lại bản ghi của bài này.";
    }
  } catch {
    if (view === recordingView) byId("record-status").textContent = "Trình duyệt đang chặn lưu bản ghi qua lần mở trang sau.";
  }
}

function renderRecorder() {
  const button = byId("record");
  const active = capturePhase === "recording";
  button.disabled = capturePhase !== "idle" && !active;
  button.classList.toggle("recording", active);
  iconAndLabel(button, active ? "stop" : "mic", active ? "Dừng ghi âm" : "Ghi âm");
  byId("delete-recording").disabled = capturePhase !== "idle";
}

function updateTimer() {
  const seconds = Math.floor((Date.now() - startedAt) / 1000);
  const formatted = Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
  byId("record-status").textContent = "Đang ghi âm " + formatted + " / 3:00";
  if (seconds >= 180 && capture?.state === "recording") capture.stop();
}

async function toggleRecording() {
  if (capturePhase === "recording") {
    if (capture.state !== "inactive") capture.stop();
    return;
  }
  if (capturePhase !== "idle") return;
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    byId("record-status").textContent = "Trình duyệt này chưa hỗ trợ ghi âm. Hãy mở trang trong Chrome, Edge hoặc Safari mới.";
    return;
  }
  const day = state.day;
  ++recordingView;
  capturePhase = "pending";
  renderRecorder();
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({audio: true});
    capture = new MediaRecorder(stream);
    const chunks = [];
    let failed = false;
    capture.ondataavailable = (event) => {
      if (event.data.size) chunks.push(event.data);
    };
    capture.onerror = () => { failed = true; };
    capture.onstop = async () => {
      clearInterval(timer);
      stream.getTracks().forEach((track) => track.stop());
      const blob = new Blob(chunks, {type: capture.mimeType || chunks[0]?.type || ""});
      capture = undefined;
      capturePhase = "saving";
      renderRecorder();
      if (!failed && blob.size) {
        memoryRecordings.set(day, blob);
        displayRecording(blob);
        try {
          await recordingTransaction("readwrite", (store) => store.put(blob, day));
          byId("record-status").textContent = "Đã lưu. Bấm phát để nghe lại.";
        } catch {
          byId("record-status").textContent = "Có thể nghe lại trong phiên này. Trình duyệt đang chặn lưu bản ghi.";
        }
      } else {
        byId("record-status").textContent = "Chưa thu được âm thanh. Hãy thử ghi lại.";
      }
      capturePhase = "idle";
      renderRecorder();
    };
    recording.pause();
    capture.start();
    capturePhase = "recording";
    startedAt = Date.now();
    updateTimer();
    timer = setInterval(updateTimer, 1000);
  } catch (error) {
    stream?.getTracks().forEach((track) => track.stop());
    capture = undefined;
    capturePhase = "idle";
    byId("record-status").textContent = error.name === "NotAllowedError"
      ? "Hãy cho phép truy cập micro trong cài đặt của trang, rồi thử lại."
      : "Không mở được micro. Kiểm tra thiết bị đầu vào rồi thử lại.";
  }
  renderRecorder();
}

async function removeRecording() {
  if (!recordingURL || capturePhase !== "idle") return;
  const day = state.day;
  ++recordingView;
  capturePhase = "deleting";
  renderRecorder();
  try {
    await recordingTransaction("readwrite", (store) => store.delete(day));
    memoryRecordings.delete(day);
    displayRecording();
    byId("record-status").textContent = "Bản ghi đã được xóa.";
  } catch {
    byId("record-status").textContent = "Chưa xóa được bản ghi. Hãy thử lại.";
  } finally {
    capturePhase = "idle";
    renderRecorder();
  }
}

function renderResources() {
  const list = byId("source-list");
  sources.forEach((source) => {
    const card = element("li", "panel source-card");
    const title = element("h3", "", source.title);
    const link = element("a", "button source-link", "Mở nguồn");
    link.href = source.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.setAttribute("aria-label", "Mở " + source.title + " trong tab mới");
    card.append(
      element("span", "source-type", source.type), title, element("p", "source-subtitle", source.ko),
      element("p", "source-note", source.note), link
    );
    list.append(card);
  });
}

byId("lesson-title").tabIndex = -1;
byId("week-one").addEventListener("click", () => { week = 0; renderCurriculum(); });
byId("week-two").addEventListener("click", () => { week = 1; renderCurriculum(); });
byId("previous").addEventListener("click", () => changeLine(lineIndex - 1));
byId("next").addEventListener("click", () => changeLine(lineIndex + 1));
byId("play").addEventListener("click", togglePlayback);
byId("play-all").addEventListener("click", () => {
  if (audioMode === "all") {
    stopSample();
    refreshPlayer("Đã dừng");
  } else {
    startPlayback("all", 0);
  }
});
byId("rate").value = state.rate;
byId("rate").addEventListener("change", (event) => {
  state.rate = event.target.value;
  sample.playbackRate = Number(state.rate);
  saveProgress();
});
byId("repeat").value = state.repeat;
byId("repeat").addEventListener("change", (event) => {
  state.repeat = event.target.value;
  saveProgress();
});
byId("transcript").addEventListener("click", () => {
  state.concealed = !state.concealed;
  renderTranscript();
  saveProgress();
});
byId("record").addEventListener("click", toggleRecording);
byId("delete-recording").addEventListener("click", removeRecording);
recording.addEventListener("play", () => {
  if (playing) {
    stopSample();
    refreshPlayer("Đã dừng");
  }
});
byId("complete").addEventListener("click", () => {
  if (state.completed.has(state.day)) state.completed.delete(state.day);
  else state.completed.add(state.day);
  if (!saveProgress()) byId("record-status").textContent = "Trình duyệt đang chặn lưu tiến độ qua lần mở trang sau.";
  renderCurriculum();
  renderCompletion();
});
byId("next-day").addEventListener("click", () => {
  if (state.day + 1 < lessons.length) openDay(state.day + 1, true);
});

const bars = [17, 24, 15, 34, 19, 48, 59, 39, 82, 54, 30, 62, 109, 148, 115, 67, 98, 171, 194, 153, 82, 126, 158, 98, 51, 81, 116, 65, 31, 52, 28, 50, 34, 20, 29, 17, 14, 22];
bars.forEach((height, index) => {
  const bar = element("i");
  bar.style.setProperty("--bar", height + "px");
  bar.style.setProperty("--fade", String(Math.min(1, .48 + height / 180 + index / 220)));
  byId("hero-wave").append(bar);
});

iconButton(byId("previous"), "prev", "Câu trước");
iconButton(byId("next"), "next", "Câu sau");
renderRecorder();
openDay(state.day, false);
renderResources();
