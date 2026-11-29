const audio = document.querySelector("#audio");
const list = document.querySelector("#trackList");
const toast = document.querySelector("#toast");
const searchInput = document.querySelector("#searchInput");
const heading = document.querySelector(".tracks-section .section-heading h2");
let tracks = [];
let current = 0;
let requestNumber = 0;
let searchTimer;
let noticeTimer;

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
  if (!Number.isFinite(seconds)) return "0:00";
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}
function trackArtwork(track) {
  return track.artworkUrl100
    ? track.artworkUrl100.replace(/100x100bb/, "300x300bb")
    : "";
}
function renderTracks() {
  if (!tracks.length) return;
  list.innerHTML = tracks
    .map((track, index) => {
      const artwork = trackArtwork(track);
      const coverStyle = artwork
        ? ` style="background-image:url('${escapeHtml(artwork)}')"`
        : "";
      const title = escapeHtml(track.trackName);
      const artist = escapeHtml(track.artistName);
      const album = escapeHtml(track.collectionName || "Single");
      const duration = track.trackTimeMillis
        ? stamp(track.trackTimeMillis / 1000)
        : "30 сек";
      return `<div class="track-row" data-index="${index}">
      <button class="track-num row-play" aria-label="Слушать ${title}">${String(index + 1).padStart(2, "0")}</button>
      <button class="track-cover artwork-cover row-play"${coverStyle} aria-label="Слушать ${title}"><span>♫</span></button>
      <button class="track-title row-play"><strong>${title}</strong><small>${artist}</small></button>
      <span class="album-name">${album}</span>
      <span class="track-duration">${duration}</span>
      <button class="track-like" aria-label="Добавить в избранное">♡</button>
    </div>`;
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
    button.addEventListener("click", () => {
      button.classList.toggle("liked");
      button.textContent = button.classList.contains("liked") ? "♥" : "♡";
      notify(
        button.classList.contains("liked")
          ? "Добавлено в любимые треки"
          : "Удалено из любимых треков",
      );
    }),
  );
}
async function searchMusic(query) {
  const cleanQuery = query.trim();
  if (cleanQuery.length < 2) {
    list.innerHTML =
      '<div class="search-hint">Введи хотя бы две буквы, чтобы найти музыку.</div>';
    return;
  }
  const thisRequest = ++requestNumber;
  heading.textContent = `Ищем «${cleanQuery}»`;
  list.innerHTML =
    '<div class="search-hint"><span class="loading-dot"></span>Ищем треки и доступные превью…</div>';
  try {
    const url = new URL("https://itunes.apple.com/search");
    url.searchParams.set("term", cleanQuery);
    url.searchParams.set("entity", "song");
    url.searchParams.set("limit", "24");
    url.searchParams.set("country", "NL");
    const response = await fetch(url, {
      headers: { Accept: "application/json" },
    });
    if (!response.ok)
      throw new Error(`Search request failed: ${response.status}`);
    const data = await response.json();
    if (thisRequest !== requestNumber) return;
    tracks = (data.results || []).filter(
      (track) => track.previewUrl && track.trackName && track.artistName,
    );
    heading.textContent = tracks.length
      ? `Результаты поиска · ${tracks.length}`
      : "Ничего не нашлось";
    if (!tracks.length) {
      list.innerHTML =
        '<div class="search-hint">Попробуй другое название или имя артиста.</div>';
      return;
    }
    renderTracks();
  } catch (error) {
    if (thisRequest !== requestNumber) return;
    heading.textContent = "Поиск музыки";
    list.innerHTML =
      '<div class="search-hint">Не удалось загрузить каталог. Проверь подключение и попробуй ещё раз.</div>';
  }
}
function scheduleSearch(query, delay = 400) {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => searchMusic(query), delay);
}
function play(index) {
  const track = tracks[index];
  if (!track?.previewUrl) {
    notify("У этого трека нет доступного превью.");
    return;
  }
  current = index;
  document.querySelector("#playerTitle").textContent = track.trackName;
  document.querySelector("#playerArtist").textContent = track.artistName;
  const cover = document.querySelector("#playerCover");
  cover.className = "cover artwork-cover";
  const artwork = trackArtwork(track);
  cover.style.backgroundImage = artwork ? `url("${artwork}")` : "";
  cover.innerHTML = artwork ? "" : "♫";
  audio.src = track.previewUrl;
  audio
    .play()
    .then(() => (document.querySelector("#togglePlay").textContent = "Ⅱ"))
    .catch(() =>
      notify("Не удалось воспроизвести превью. Попробуй другой трек."),
    );
}
function togglePlayback() {
  if (!audio.src) {
    if (tracks.length) play(0);
    else notify("Сначала найди трек через поиск.");
    return;
  }
  if (audio.paused) {
    audio
      .play()
      .then(() => (document.querySelector("#togglePlay").textContent = "Ⅱ"))
      .catch(() => notify("Не удалось начать воспроизведение"));
  } else {
    audio.pause();
    document.querySelector("#togglePlay").textContent = "▶";
  }
}
function playNext(direction = 1) {
  if (tracks.length)
    play((current + direction + tracks.length) % tracks.length);
}
searchInput.addEventListener("input", (event) => {
  const query = event.target.value;
  if (query.trim().length < 2) {
    requestNumber++;
    heading.textContent = "Найди свой следующий любимый трек";
    tracks = [];
    list.innerHTML =
      '<div class="search-hint">Начни вводить название песни или артиста в строке поиска.</div>';
    return;
  }
  scheduleSearch(query);
});
document.querySelector("#togglePlay").addEventListener("click", togglePlayback);
document.querySelector("#next").addEventListener("click", () => playNext(1));
document.querySelector("#prev").addEventListener("click", () => playNext(-1));
document
  .querySelector("#volume")
  .addEventListener(
    "input",
    (event) => (audio.volume = Number(event.target.value)),
  );
audio.volume = 0.7;
audio.addEventListener("timeupdate", () => {
  const progress = audio.duration
    ? (audio.currentTime / audio.duration) * 100
    : 0;
  const seek = document.querySelector("#seek");
  seek.value = progress;
  seek.style.setProperty("--progress", `${progress}%`);
  document.querySelector("#currentTime").textContent = stamp(audio.currentTime);
  document.querySelector("#duration").textContent = stamp(audio.duration || 30);
});
document.querySelector("#seek").addEventListener("input", (event) => {
  if (audio.duration)
    audio.currentTime = (audio.duration * Number(event.target.value)) / 100;
});
audio.addEventListener("ended", () => playNext(1));
audio.addEventListener(
  "play",
  () => (document.querySelector("#togglePlay").textContent = "Ⅱ"),
);
audio.addEventListener(
  "pause",
  () => (document.querySelector("#togglePlay").textContent = "▶"),
);
document.querySelector("#likeCurrent").addEventListener("click", (event) => {
  event.currentTarget.classList.toggle("liked");
  event.currentTarget.textContent = event.currentTarget.classList.contains(
    "liked",
  )
    ? "♥"
    : "♡";
  notify("Сохранено в любимые треки");
});
document.querySelectorAll(".mood-card").forEach((button) =>
  button.addEventListener("click", () => {
    const moods = {
      "После полуночи": "chill indie",
      "На фокус": "lofi instrumental",
      "Аниме вайб": "anime soundtrack",
      Энергия: "upbeat pop",
      "Поймать волну": "upbeat pop",
    };
    const query = moods[button.dataset.mood] || button.dataset.mood;
    searchInput.value = query;
    searchMusic(query);
    document
      .querySelector("#library")
      .scrollIntoView({ behavior: "smooth", block: "start" });
  }),
);
document.querySelector(".hero-play").addEventListener("click", () => {
  searchInput.value = "dream pop";
  searchMusic("dream pop");
  document
    .querySelector("#library")
    .scrollIntoView({ behavior: "smooth", block: "start" });
});
document.querySelector(".shuffle").addEventListener("click", () => {
  if (!tracks.length) {
    notify("Сначала найди музыку через поиск.");
    return;
  }
  play(Math.floor(Math.random() * tracks.length));
});
document.querySelector(".repeat").addEventListener("click", () => {
  audio.loop = !audio.loop;
  notify(audio.loop ? "Повтор включён" : "Повтор выключен");
});
document
  .querySelector(".expand")
  .addEventListener("click", () => notify("Полный экран скоро появится"));
document
  .querySelector(".plus")
  .addEventListener("click", () =>
    notify("Создание подборок добавим следующим шагом"),
  );
document.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    searchInput.focus();
  }
  if (
    event.code === "Space" &&
    event.target.tagName !== "INPUT" &&
    event.target.tagName !== "TEXTAREA"
  ) {
    event.preventDefault();
    togglePlayback();
  }
});
heading.textContent = "Найди свой следующий любимый трек";
list.innerHTML =
  '<div class="search-hint">Начни вводить название песни или артиста в строке поиска.</div>';
