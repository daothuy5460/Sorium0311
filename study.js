"use strict";

(() => {
  const {topics, clips} = window.LISTENING_GUIDE;
  const key = "sori-shadowing-vocabulary-v1";
  const pageSize = 8;
  const terms = clips.flatMap((clip) => clip.words.map(([korean, meaning, context, example, translation], index) => ({
    id: clip.id + "-" + index, clip, korean, meaning, context, example, translation
  })));
  const termIds = new Set(terms.map((term) => term.id));
  const learned = loadLearned();
  let topic = "";
  let studyMode = false;
  let position = 0;

  function loadLearned() {
    try {
      const stored = JSON.parse(localStorage.getItem(key));
      return new Set(Array.isArray(stored) ? stored.filter((id) => termIds.has(id)) : []);
    } catch {
      return new Set();
    }
  }

  function saveLearned() {
    try {
      localStorage.setItem(key, JSON.stringify([...learned]));
    } catch {
      byId("vocab-storage").textContent = "Trình duyệt đang chặn lưu trạng thái từ vựng.";
    }
  }

  function studyButton(label, onClick, style = "button-secondary") {
    const button = element("button", "button " + style, label);
    button.type = "button";
    button.addEventListener("click", onClick);
    return button;
  }

  function externalLink(label, href, className) {
    const link = element("a", className, label);
    link.href = href;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    return link;
  }

  function koreanElement(tag, cls, label) {
    const node = element(tag, cls, label);
    node.lang = "ko";
    return node;
  }

  function showClipWords(clipId) {
    byId("vocab-clip").value = clipId;
    byId("vocab-query").value = "";
    byId("vocab-unlearned").checked = false;
    studyMode = false;
    resetVocabulary();
    window.location.hash = "vocabulary";
    byId("vocabulary-title").focus({preventScroll: true});
  }

  function makeClip(clip) {
    const card = element("li", "panel listen-card");
    card.id = "listen-" + clip.id;
    const meta = element("div", "listen-meta");
    meta.append(element("span", "source-type", topics[clip.topic]), element("span", "", clip.source));
    const exercise = element("p", "listen-guide");
    exercise.append(element("strong", "", "Cách luyện "), document.createTextNode(clip.exercise));

    const links = element("div", "listen-links");
    links.append(externalLink("Mở bài nghe", clip.url, "button button-secondary"));
    clip.links.forEach(({label, url}) => links.append(externalLink(label, url, "listen-secondary")));

    const detail = element("details", "listen-words");
    const wordLabel = clip.verified ? "Từ trong lời" : "Từ chuẩn bị";
    detail.append(element("summary", "", wordLabel + " · " + clip.words.length + " mục"));
    detail.append(element("p", "study-note", clip.basis));
    const words = element("ul");
    clip.words.forEach(([korean, meaning]) => {
      const word = element("li");
      word.append(koreanElement("strong", "", korean), document.createTextNode(" · " + meaning));
      words.append(word);
    });
    detail.append(words, studyButton("Ôn từ của bài này", () => showClipWords(clip.id)));

    card.append(
      meta, element("h3", "", clip.title), koreanElement("p", "source-subtitle", clip.korean),
      element("p", "listen-guide", clip.segment), element("p", "", clip.summary), exercise, links, detail
    );
    return card;
  }

  const cards = clips.map(makeClip);
  byId("listening-list").append(...cards);
  const filters = new Map(Object.entries({"": "Tất cả", ...topics}).map(([id, label]) => {
    const button = studyButton(label, () => {
      topic = id;
      updateListening();
    });
    byId("listening-filters").append(button);
    return [id, button];
  }));

  function updateListening() {
    filters.forEach((button, id) => button.setAttribute("aria-pressed", String(id === topic)));
    clips.forEach((clip, index) => { cards[index].hidden = Boolean(topic && clip.topic !== topic); });
  }

  function normalized(text) {
    return text.toLocaleLowerCase("vi").normalize("NFC")
      .replace(/\p{Script=Latin}/gu, (character) => character.normalize("NFD").replace(/\p{M}/gu, ""))
      .replaceAll("đ", "d")
      .trim();
  }

  function getVisibleTerms() {
    const query = normalized(byId("vocab-query").value);
    const clipId = byId("vocab-clip").value;
    const unlearnedOnly = byId("vocab-unlearned").checked;
    return terms.filter((term) => (!clipId || term.clip.id === clipId)
      && (!unlearnedOnly || !learned.has(term.id))
      && (!query || normalized(term.korean + " " + term.meaning + " " + term.context).includes(query)));
  }

  function createTermContent(term) {
    const content = element("div");
    content.append(
      element("p", "vocab-meaning", term.meaning),
      element("p", "vocab-context", term.context),
      koreanElement("p", "vocab-example", term.example),
      element("p", "vocab-translation", term.translation)
    );
    const mark = studyButton("", () => {
      if (learned.has(term.id)) learned.delete(term.id);
      else learned.add(term.id);
      saveLearned();
      if (byId("vocab-unlearned").checked) {
        renderVocabulary();
        const target = studyMode ? byId("vocab-card").querySelector("button") : byId("vocab-list").querySelector("button");
        (target || byId("vocab-unlearned")).focus();
      } else {
        updateMark();
        updateVocabularyCount(getVisibleTerms().length);
      }
    });
    function updateMark() {
      const known = learned.has(term.id);
      mark.setAttribute("aria-pressed", String(known));
      mark.textContent = known ? "Đã thuộc" : "Đánh dấu đã thuộc";
      mark.setAttribute("aria-label", mark.textContent + " · " + term.korean);
    }
    updateMark();
    content.append(mark);
    return content;
  }

  function termHeader(term) {
    return [
      koreanElement("h3", "", term.korean),
      element("small", "", term.clip.title + " · " + (term.clip.verified ? "Từ trong lời" : "Từ chuẩn bị"))
    ];
  }

  function updateVocabularyCount(visible) {
    byId("vocab-count").textContent = visible + " từ trong kết quả · Đã thuộc " + learned.size + "/" + terms.length + " từ";
  }

  function renderVocabulary() {
    const shown = getVisibleTerms();
    const count = shown.length;
    const list = byId("vocab-list");
    const card = byId("vocab-card");
    const mode = byId("vocab-mode");
    const lastPosition = studyMode ? count - 1 : Math.ceil(count / pageSize) - 1;
    position = Math.max(0, Math.min(lastPosition, position));
    mode.setAttribute("aria-pressed", String(studyMode));
    mode.textContent = studyMode ? "Xem danh sách" : "Ôn bằng thẻ";
    updateVocabularyCount(count);
    byId("vocab-pagination").hidden = lastPosition < 1;
    byId("vocab-prev").disabled = position === 0;
    byId("vocab-next").disabled = position >= lastPosition;
    byId("vocab-position").textContent = (studyMode ? "Thẻ " : "Trang ") + (position + 1) + " / " + (lastPosition + 1);
    list.replaceChildren();
    card.replaceChildren();
    card.hidden = !studyMode || !count;
    list.hidden = studyMode && count > 0;

    if (!count) {
      list.append(element("li", "study-empty", "Không có từ phù hợp. Hãy thử từ khóa hoặc bộ lọc khác."));
      return;
    }

    if (studyMode) {
      const term = shown[position];
      const content = createTermContent(term);
      content.hidden = true;
      const reveal = studyButton("Hiện nghĩa", () => {
        content.hidden = !content.hidden;
        reveal.textContent = content.hidden ? "Hiện nghĩa" : "Ẩn nghĩa";
        reveal.setAttribute("aria-expanded", String(!content.hidden));
      });
      content.id = "flashcard-answer";
      reveal.setAttribute("aria-expanded", "false");
      reveal.setAttribute("aria-controls", content.id);
      card.append(...termHeader(term), reveal, content);
      return;
    }

    shown.slice(position * pageSize, (position + 1) * pageSize).forEach((term) => {
      const item = element("li", "vocab-entry");
      item.append(...termHeader(term), createTermContent(term));
      list.append(item);
    });
  }

  function resetVocabulary() {
    position = 0;
    renderVocabulary();
  }

  clips.forEach((clip) => {
    const option = element("option", "", clip.title);
    option.value = clip.id;
    byId("vocab-clip").append(option);
  });
  byId("vocab-query").addEventListener("input", resetVocabulary);
  byId("vocab-clip").addEventListener("change", resetVocabulary);
  byId("vocab-unlearned").addEventListener("change", resetVocabulary);
  byId("vocab-mode").addEventListener("click", () => {
    studyMode = !studyMode;
    resetVocabulary();
  });
  byId("vocab-prev").addEventListener("click", () => {
    position -= 1;
    renderVocabulary();
    if (byId("vocab-prev").disabled) byId("vocab-next").focus();
  });
  byId("vocab-next").addEventListener("click", () => {
    position += 1;
    renderVocabulary();
    if (byId("vocab-next").disabled) byId("vocab-prev").focus();
  });

  updateListening();
  renderVocabulary();
})();
