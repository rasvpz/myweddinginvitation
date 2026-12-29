const body = document.body;
const statusMessage = document.getElementById("story-status");
const control = document.getElementById("story-control");
const controlLabel = document.getElementById("control-label");
const chapters = {
  venue: document.getElementById("venue"),
  first: document.getElementById("memory-one"),
  second: document.getElementById("memory-two"),
  finale: document.getElementById("finale")
};

const story = {
  state: "playing",
  phase: "opening",
  timeout: null,
  deadline: 0,
  remaining: 0,
  activeChapter: null
};

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const chapterDuration = reduceMotion ? 12000 : 8000;

function preloadStoryImages() {
  const images = Array.from(document.querySelectorAll(".story-photo"));
  return Promise.all(images.map((image) => {
    if (image.complete && image.naturalWidth > 0) return Promise.resolve();
    return new Promise((resolve) => {
      image.addEventListener("load", resolve, { once: true });
      image.addEventListener("error", resolve, { once: true });
    });
  }));
}

function setState(state) {
  story.state = state;
  body.dataset.state = state;
  const paused = state === "paused";
  control.setAttribute("aria-pressed", String(paused));
  controlLabel.textContent = paused ? "Resume story" : state === "completed" ? "Story complete" : "Pause story";
  control.disabled = state === "completed";
  statusMessage.textContent = paused ? "Story paused." : state === "completed" ? "Story complete." : "Story playing.";
}

function schedule(callback, delay) {
  clearTimeout(story.timeout);
  story.remaining = delay;
  story.deadline = Date.now() + delay;
  story.timeout = window.setTimeout(() => {
    story.timeout = null;
    story.remaining = 0;
    if (story.state === "playing") callback();
  }, delay);
}

function pauseStory() {
  if (story.state !== "playing" || story.phase === "completed") return;
  if (story.timeout !== null) {
    clearTimeout(story.timeout);
    story.remaining = Math.max(0, story.deadline - Date.now());
    story.timeout = null;
  }
  setState("paused");
}

function resumeStory() {
  if (story.state !== "paused") return;
  setState("playing");

  if (story.phase === "opening") {
    document.querySelector(".route-pin").style.animationPlayState = "running";
  } else if (story.phase === "venue") {
    schedule(revealFirstMemory, story.remaining || 0);
  } else if (story.phase === "first-memory") {
    schedule(() => revealMemory(1), story.remaining || 0);
  } else if (story.phase === "second-memory") {
    schedule(() => revealMemory(2), story.remaining || 0);
  }
}

function revealChapter(chapter, announce) {
  chapter.hidden = false;
  chapter.classList.add("is-revealed");
  story.activeChapter = chapter;
  if (announce) statusMessage.textContent = announce;
  chapter.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
}

function revealVenue() {
  if (story.state !== "playing" || story.phase !== "opening") return;
  story.phase = "venue";
  revealChapter(chapters.venue, "Wedding venue location.");
  schedule(revealFirstMemory, chapterDuration);
}

function revealFirstMemory() {
  if (story.state !== "playing" || story.phase !== "venue") return;
  story.phase = "first-memory";
  revealChapter(chapters.first, "Chapter two: the promise.");
  schedule(() => revealMemory(1), chapterDuration);
}

function revealMemory(index) {
  if (story.state !== "playing") return;
  if (index === 1 && story.phase === "first-memory") {
    story.phase = "second-memory";
    revealChapter(chapters.second, "Chapter three: our favorite place.");
    schedule(() => revealMemory(2), chapterDuration);
    return;
  }

  if (index === 2 && story.phase === "second-memory") {
    story.phase = "finale";
    revealChapter(chapters.finale, "The final invitation.");
    story.phase = "completed";
    setState("completed");
  }
}

document.querySelector(".route-pin").addEventListener("animationend", revealVenue, { once: true });

document.querySelectorAll(".photo-frame").forEach((frame) => {
  frame.addEventListener("pointerdown", pauseStory);
  frame.addEventListener("click", (event) => {
    event.preventDefault();
    pauseStory();
  });
});

control.addEventListener("click", () => {
  if (story.state === "paused") resumeStory();
  else pauseStory();
});

document.getElementById("continue-story").addEventListener("click", () => {
  if (story.phase !== "venue" || story.state !== "playing") return;
  clearTimeout(story.timeout);
  story.timeout = null;
  story.remaining = 0;
  revealFirstMemory();
});

preloadStoryImages().then(() => {
  document.querySelector(".opening").classList.add("is-revealed");
  if (reduceMotion) {
    document.querySelector(".route-pin").style.animation = "none";
    revealVenue();
  }
}).catch((error) => {
  console.error("Could not prepare the invitation photos.", error);
});
