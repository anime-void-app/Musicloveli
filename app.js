const audio = document.querySelector("#audio");
const list = document.querySelector("#trackList");
const toast = document.querySelector("#toast");
const searchInput = document.querySelector("#searchInput");
const heading = document.querySelector(".tracks-section .section-heading h2");
const seekers = [
  document.querySelector("#seek"),
  document.querySelector("#expandedSeek"),
];
const waveform = document.querySelector(".expanded-waveform");
waveform.innerHTML = Array.from({ length: 58 }, (_, index) => {
  const height =
    15 + Math.abs(Math.sin(index * 1.73) * Math.cos(index * 0.37)) * 77;
  return `<i class="wave-bar" style="--bar-height:${height}%"></i>`;
}).join("");
const expandedPlayer = document.querySelector("#expandedPlayer");
let tracks = [];
let current = -1;
let activeTrack = null;
let requestNumber = 0;
let searchTimer;
let noticeTimer;
let repeatCurrent = false;
let lastVolume = 0.7;
let muted = false;
audio.volume = lastVolume;
let favorites = new Set(
  JSON.parse(localStorage.getItem("musicloveli-favorites") || "[]"),
);

function notify(text) {
  toast.textContent = text;
  toast.classList.add("show");
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => toast.classList.remove("show"), 2600);
}
function escapeHtml(value = "") {
  return String(value).replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ],
  );
}
function stamp(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = Math.floor(seconds % 60);
  return hours
    ? `${hours}:${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`
    : `${minutes}:${String(remainder).padStart(2, "0")}`;
}
function artworkFor(track) {
  return `https://archive.org/services/img/${encodeURIComponent(track.identifier)}`;
}
function saveFavorites() {
  localStorage.setItem("musicloveli-favorites", JSON.stringify([...favorites]));
}
function isLiked(track) {
  return favorites.has(track.identifier);
}
function toggleLike(track) {
  if (isLiked(track)) favorites.delete(track.identifier);
  else favorites.add(track.identifier);
  saveFavorites();
  renderTracks();
  updateLikeButtons();
  notify(isLiked(track) ? "Добавлено в любимые" : "Удалено из любимых");
}
function renderTracks() {
  if (!tracks.length) return;
  list.innerHTML = tracks
    .map((track, index) => {
      const title = escapeHtml(track.trackName || "Без названия");
      const artist = escapeHtml(track.artistName || "Неизвестный исполнитель");
      const album = escapeHtml(
        track.collectionName || "Открытая музыкальная библиотека",
      );
      const artwork = artworkFor(track);
      const duration = track.duration ? stamp(track.duration) : "Полный трек";
      return `<article class="track-row${index === current ? " is-current" : ""}" data-index="${index}">
      <button class="track-num row-play" aria-label="Воспроизвести ${title}">${index === current && !audio.paused ? "♫" : String(index + 1).padStart(2, "0")}</button>
      <button class="track-cover artwork-cover row-play" style="background-image:url('${artwork}')" aria-label="Воспроизвести ${title}"><span>♫</span></button>
      <button class="track-title row-play"><strong>${title}</strong><small>${artist}</small></button>
      <span class="album-name">${album}</span>
      <span class="track-duration">${duration}</span>
      <button class="track-like${isLiked(track) ? " liked" : ""}" aria-label="${isLiked(track) ? "Убрать из" : "Добавить в"} избранное">${isLiked(track) ? "♥" : "♡"}</button>
    </article>`;
    })
    .join("");
  list
    .querySelectorAll(".row-play")
    .forEach((button) =>
      button.addEventListener("click", () =>
        play(Number(button.closest(".track-row").dataset.index)),
      ),
    );
  list.querySelectorAll(".track-like").forEach((button) =>
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      toggleLike(tracks[Number(button.closest(".track-row").dataset.index)]);
    }),
  );
}
function parseRuntime(value) {
  if (!value) return 0;
  if (Number.isFinite(Number(value))) return Number(value);
  const parts = String(value).split(":").map(Number);
  return parts.reduce((total, part) => total * 60 + part, 0);
}
function isOpenLicense(value = "") {
  try {
    const license = new URL(value);
    return (
      ["creativecommons.org", "www.creativecommons.org"].includes(
        license.hostname.toLowerCase(),
      ) && /\/(licenses|publicdomain)\//i.test(license.pathname)
    );
  } catch {
    return false;
  }
}
function safeCreator(value) {
  if (Array.isArray(value)) return value.filter(Boolean).slice(0, 2).join(", ");
  return value || "";
}
async function loadArchiveItem(doc) {
  try {
    const response = await fetch(
      `https://archive.org/metadata/${encodeURIComponent(doc.identifier)}`,
    );
    if (!response.ok) return null;
    const item = await response.json();
    const metadata = item.metadata || {};
    const license =
      metadata.licenseurl || metadata.license_url || doc.licenseurl || "";
    if (!isOpenLicense(license)) return null;
    const files = (item.files || [])
      .filter((file) => {
        const name = String(file.name || "").toLowerCase();
        const format = String(file.format || "").toLowerCase();
        const duration = parseRuntime(file.length);
        const fileSize = Number(file.size || 0);
        return (
          name.endsWith(".mp3") &&
          !/(sample|preview|snippet|_64kb|spectrogram|thumb|itemimage|30[-_ ]?sec)/.test(
            name,
          ) &&
          (format.includes("mp3") || !format) &&
          fileSize >= 500_000 &&
          (!duration || duration >= 60)
        );
      })
      .sort((a, b) => Number(b.size || 0) - Number(a.size || 0));
    const file = files[0];
    if (!file) return null;
    const directFile = file.name.split("/").map(encodeURIComponent).join("/");
    const creators = safeCreator(
      metadata.creator || metadata.artist || doc.creator,
    );
    return {
      identifier: doc.identifier,
      trackName: metadata.title || doc.title || "Без названия",
      artistName: creators || "Независимый автор",
      collectionName: metadata.album || metadata.collection || "Open Audio",
      streamUrl: `https://archive.org/download/${encodeURIComponent(doc.identifier)}/${directFile}`,
      licenseUrl: license,
      licenseName:
        license
          .match(/creativecommons\.org\/(licenses|publicdomain)\/[^/]+/i)?.[0]
          ?.split("/")
          .slice(-1)[0]
          ?.toUpperCase()
          .replaceAll("-", " ") || "OPEN LICENSE",
      duration: parseRuntime(metadata.runtime || file.length),
      artworkUrl100: artworkFor({ identifier: doc.identifier }),
      fileSize: Number(file.size || 0),
    };
  } catch {
    return null;
  }
}
async function searchMusic(query) {
  const cleanQuery = query
    .trim()
    .replace(/[^\p{L}\p{N}\s'-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (cleanQuery.length < 2) return;
  const thisRequest = ++requestNumber;
  heading.textContent = `Ищем «${cleanQuery}»`;
  list.innerHTML =
    '<div class="search-hint"><span class="loading-dot"></span>Ищем полные записи с открытой лицензией…</div>';
  try {
    const url = new URL("https://archive.org/advancedsearch.php");
    url.searchParams.set("q", `${cleanQuery} AND mediatype:audio`);
    url.searchParams.append("fl[]", "identifier");
    url.searchParams.append("fl[]", "title");
    url.searchParams.append("fl[]", "creator");
    url.searchParams.append("fl[]", "licenseurl");
    url.searchParams.set("sort[]", "downloads desc");
    url.searchParams.set("rows", "18");
    url.searchParams.set("output", "json");
    const response = await fetch(url);
    if (!response.ok)
      throw new Error(`Archive search failed: ${response.status}`);
    const data = await response.json();
    if (thisRequest !== requestNumber) return;
    const docs = data.response?.docs || [];
    const results = await Promise.all(docs.slice(0, 14).map(loadArchiveItem));
    if (thisRequest !== requestNumber) return;
    tracks = results.filter(Boolean).slice(0, 12);
    current = -1;
    heading.textContent = tracks.length
      ? `Полные треки · ${tracks.length}`
      : "Открытых треков не нашлось";
    if (!tracks.length) {
      list.innerHTML =
        '<div class="search-hint">По этому запросу не нашлось подходящих открыто лицензированных MP3. Попробуй имя артиста, жанр или запрос на английском.</div>';
      return;
    }
    renderTracks();
  } catch {
    if (thisRequest !== requestNumber) return;
    heading.textContent = "Поиск музыки";
    list.innerHTML =
      '<div class="search-hint">Не удалось связаться с музыкальным каталогом. Проверь интернет и попробуй ещё раз.</div>';
  }
}
function scheduleSearch(query, delay = 450) {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => searchMusic(query), delay);
}
const playIconMarkup =
  '<svg class="player-icon play-glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.8a1 1 0 0 1 1.5-.86l10.1 6.2a1 1 0 0 1 0 1.72l-10.1 6.2a1 1 0 0 1-1.5-.86z" /></svg>';
const pauseIconMarkup =
  '<svg class="player-icon pause-glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5h3.2v13H8zM15 5.5h3.2v13H15z" /></svg>';
function setPlaybackButtons(playing) {
  for (const button of [
    document.querySelector("#togglePlay"),
    document.querySelector("#expandedToggle"),
  ]) {
    button.innerHTML = playing ? pauseIconMarkup : playIconMarkup;
    button.setAttribute("aria-label", playing ? "Пауза" : "Воспроизвести");
  }
}
function updateLikeButtons() {
  const track = activeTrack;
  const button = document.querySelector("#expandedLike");
  if (button) {
    button.classList.toggle("liked", Boolean(track && isLiked(track)));
    button.textContent = track && isLiked(track) ? "♥" : "♡";
  }
}
function updateArtwork(track) {
  const artwork = artworkFor(track);
  const cover = document.querySelector("#playerCover");
  cover.style.backgroundImage = `url("${artwork}")`;
  cover.innerHTML = "";
  document.querySelector("#expandedArtwork").src = artwork;
  document.querySelector("#expandedBackdrop").style.backgroundImage =
    `url("${artwork}")`;
}
function play(index) {
  const track = tracks[index];
  if (!track?.streamUrl) return;
  current = index;
  activeTrack = track;
  document.querySelector("#playerTitle").textContent = track.trackName;
  document.querySelector("#playerArtist").textContent = track.artistName;
  document.querySelector("#expandedTitle").textContent = track.trackName;
  document.querySelector("#expandedArtist").textContent = track.artistName;
  document.querySelector("#trackLicense").textContent =
    `${track.licenseName} · открыть лицензию ↗`;
  document.querySelector("#trackLicense").href = track.licenseUrl;
  updateArtwork(track);
  updateLikeButtons();
  audio.pause();
  audio.src = track.streamUrl;
  audio.load();
  renderTracks();
  audio
    .play()
    .catch(() =>
      notify("Этот архивный файл не удалось открыть. Попробуй соседний трек."),
    );
}
function playNext(direction = 1) {
  if (tracks.length)
    play((Math.max(current, 0) + direction + tracks.length) % tracks.length);
}
function togglePlayback() {
  if (!audio.src) {
    if (tracks.length) play(0);
    else notify("Сначала найди трек через поиск.");
  } else if (audio.paused) {
    audio.play().catch(() => notify("Не удалось начать воспроизведение"));
  } else audio.pause();
}
function syncProgress() {
  const duration = audio.duration || 0;
  const progress = duration ? (audio.currentTime / duration) * 100 : 0;
  for (const seek of seekers) {
    seek.value = progress;
    seek.style.setProperty("--progress", `${progress}%`);
  }
  document.querySelector("#currentTime").textContent = stamp(audio.currentTime);
  document.querySelector("#duration").textContent = stamp(duration);
  document.querySelector("#expandedCurrentTime").textContent = stamp(
    audio.currentTime,
  );
  document.querySelector("#expandedDuration").textContent = stamp(duration);
  waveform.querySelectorAll(".wave-bar").forEach((bar, index, bars) => {
    bar.classList.toggle("played", index / bars.length <= progress / 100);
  });
}
function setVolume(value) {
  const level = Math.max(0, Math.min(1, Number(value)));
  audio.volume = level;
  muted = level === 0;
  if (level > 0) lastVolume = level;
  document.querySelector("#volume").value = level;
  document.querySelector("#expandedVolume").value = level;
  document.querySelector("#mute").textContent = level ? "◖" : "◗";
  document.querySelector("#expandedMute").textContent = level ? "◖" : "◗";
}
function toggleMute() {
  muted = !muted;
  setVolume(muted ? 0 : lastVolume || 0.7);
}
function toggleExpanded() {
  if (!expandedPlayer.open) expandedPlayer.showModal();
}
searchInput.addEventListener("input", (event) => {
  const query = event.target.value;
  if (query.trim().length < 2) {
    clearTimeout(searchTimer);
    requestNumber++;
    tracks = [];
    heading.textContent = "Найди свой следующий трек";
    list.innerHTML =
      '<div class="search-hint">Введи название или исполнителя — найдём полные треки, доступные по открытой лицензии.</div>';
    return;
  }
  scheduleSearch(query);
});
document.querySelector("#togglePlay").addEventListener("click", togglePlayback);
document
  .querySelector("#expandedToggle")
  .addEventListener("click", togglePlayback);
document.querySelector("#next").addEventListener("click", () => playNext(1));
document
  .querySelector("#expandedNext")
  .addEventListener("click", () => playNext(1));
document.querySelector("#prev").addEventListener("click", () => playNext(-1));
document
  .querySelector("#expandedPrev")
  .addEventListener("click", () => playNext(-1));
for (const seek of seekers)
  seek.addEventListener("input", (event) => {
    if (audio.duration)
      audio.currentTime = (audio.duration * Number(event.target.value)) / 100;
  });
waveform.addEventListener("click", (event) => {
  if (!audio.duration) return;
  const bounds = waveform.getBoundingClientRect();
  audio.currentTime =
    audio.duration *
    Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
});
document
  .querySelector("#volume")
  .addEventListener("input", (event) => setVolume(event.target.value));
document
  .querySelector("#expandedVolume")
  .addEventListener("input", (event) => setVolume(event.target.value));
document.querySelector("#mute").addEventListener("click", toggleMute);
document.querySelector("#expandedMute").addEventListener("click", toggleMute);
document
  .querySelector("#expandPlayer")
  .addEventListener("click", toggleExpanded);
document
  .querySelector("#openExpandedPlayer")
  .addEventListener("click", toggleExpanded);
document
  .querySelector("#closeExpanded")
  .addEventListener("click", () => expandedPlayer.close());
expandedPlayer.addEventListener("click", (event) => {
  if (event.target === expandedPlayer) expandedPlayer.close();
});
document
  .querySelector("#shuffle")
  .addEventListener("click", () =>
    tracks.length
      ? play(Math.floor(Math.random() * tracks.length))
      : notify("Сначала найди музыку через поиск."),
  );
document
  .querySelector("#expandedShuffle")
  .addEventListener("click", () =>
    tracks.length
      ? play(Math.floor(Math.random() * tracks.length))
      : notify("Сначала найди музыку через поиск."),
  );
document.querySelector("#repeat").addEventListener("click", (event) => {
  repeatCurrent = !repeatCurrent;
  audio.loop = repeatCurrent;
  event.currentTarget.classList.toggle("active", repeatCurrent);
  event.currentTarget.setAttribute(
    "aria-label",
    repeatCurrent ? "Повтор включён" : "Повтор выключен",
  );
  notify(repeatCurrent ? "Повтор включён" : "Повтор выключен");
});
document.querySelector("#expandedLike").addEventListener("click", () => {
  if (activeTrack) toggleLike(activeTrack);
  else notify("Сначала выбери трек.");
});
const moodQueries = {
  "После полуночи": "ambient night",
  "На фокус": "instrumental focus",
  "Аниме вайб": "anime soundtrack",
  Энергия: "electronic dance",
};
document.querySelectorAll(".mood-card").forEach((button) =>
  button.addEventListener("click", () => {
    const query = moodQueries[button.dataset.mood] || button.dataset.mood;
    searchInput.value = query;
    searchMusic(query);
    document
      .querySelector("#library")
      .scrollIntoView({ behavior: "smooth", block: "start" });
  }),
);
document.querySelector(".hero-play").addEventListener("click", () => {
  searchInput.focus();
  searchInput.scrollIntoView({ behavior: "smooth", block: "center" });
});
document
  .querySelector(".plus")
  .addEventListener("click", () =>
    notify("Создание подборок добавим следующим шагом"),
  );
document.querySelectorAll(".mobile-tab").forEach((tab) =>
  tab.addEventListener("click", () => {
    document
      .querySelectorAll(".mobile-tab")
      .forEach((item) => item.classList.remove("active"));
    tab.classList.add("active");
    if (tab.getAttribute("href") === "#search")
      setTimeout(() => searchInput.focus(), 250);
  }),
);
document.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    searchInput.focus();
  }
  if (
    event.code === "Space" &&
    !["INPUT", "TEXTAREA", "BUTTON"].includes(event.target.tagName) &&
    !expandedPlayer.open
  ) {
    event.preventDefault();
    togglePlayback();
  }
  if (event.key === "Escape" && expandedPlayer.open) expandedPlayer.close();
});
for (const eventName of [
  "timeupdate",
  "durationchange",
  "loadedmetadata",
  "seeked",
])
  audio.addEventListener(eventName, syncProgress);
audio.addEventListener("play", () => setPlaybackButtons(true));
audio.addEventListener("pause", () => setPlaybackButtons(false));
audio.addEventListener("ended", () => {
  if (!repeatCurrent) playNext(1);
});
heading.textContent = "Найди свой следующий трек";
list.innerHTML =
  '<div class="search-hint"><span class="hint-mark">⌕</span><span>Начни с поиска: введи название, исполнителя или нажми на настроение выше.</span></div>';
