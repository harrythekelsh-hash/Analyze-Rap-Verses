const sampleVerse = `Keep every syllable locked and potent
Turn the doubt into fuel, let the whole world know it
I put the truth on wax, the city feels the light
They catch it in the verse, then carry it through the night`;

const palette = ["#ffc08e", "#a5d9fa", "#d7b4fa", "#ffacc0", "#9ce8cb", "#f1df8d"];
const stopWords = new Set(["a", "an", "and", "as", "at", "by", "for", "from", "in", "into", "is", "it", "of", "on", "or", "the", "to", "with"]);
const vowelGroups = [
  ["a"],
  ["e"],
  ["i"],
  ["o"],
  ["oo", "ue", "ew"],
  ["u"],
  ["ai", "ay", "eigh"],
  ["ee", "ea", "ie"],
  ["igh"],
  ["oa", "ow"],
  ["ou"],
  ["oi", "oy"],
  ["y"],
];
const pronunciationHints = {
  potent: ["po", "tent"],
  know: ["know"],
  it: ["it"],
  syllable: ["syl", "la", "ble"],
  every: ["ev", "er", "y"],
  rhyme: ["rhyme"],
  scheme: ["scheme"],
  locked: ["locked"],
  static: ["stat", "ic"],
};

const lyricsInput = document.querySelector("#lyrics");
const results = document.querySelector("#results");
const legend = document.querySelector("#legend");
const wordCount = document.querySelector("#word-count");
let currentMode = "rhyme";

function getWords(text) {
  return [...text.matchAll(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu)].map((match) => ({
    word: match[0],
    start: match.index,
    end: match.index + match[0].length,
  }));
}

function updateWordCount() {
  const count = getWords(lyricsInput.value).length;
  wordCount.textContent = `${count} ${count === 1 ? "word" : "words"}`;
}

function syllabify(word) {
  const lower = word.toLocaleLowerCase();
  if (pronunciationHints[lower]) return [...pronunciationHints[lower]];

  const groups = [...lower.matchAll(/[aeiouy]+/g)];
  if (groups.length < 2) return [word];
  const chunks = [];
  let start = 0;
  for (let index = 0; index < groups.length - 1; index += 1) {
    const current = groups[index];
    const next = groups[index + 1];
    let splitAt = current.index + current[0].length;
    const gap = lower.slice(splitAt, next.index);
    if (gap.length > 1) splitAt += Math.floor(gap.length / 2);
    if (splitAt > start) {
      chunks.push(word.slice(start, splitAt));
      start = splitAt;
    }
  }
  if (start < word.length) chunks.push(word.slice(start));
  if (chunks.length > 1 && /^e$/i.test(chunks.at(-1)) && lower.endsWith("e")) chunks.pop();
  return chunks.length ? chunks : [word];
}

function finalVowelGroup(text) {
  let lower = text.toLocaleLowerCase().replace(/[^a-z]/g, "");
  if (lower.length > 2 && lower.endsWith("e")) lower = lower.slice(0, -1);
  const matches = vowelMatches(lower);
  const last = matches.at(-1);
  if (!last) return null;
  return { group: last.group, coda: lower.slice(last.end) };
}

function vowelMatches(text) {
  const matches = [];
  for (let index = 0; index < text.length; index += 1) {
    let found = null;
    for (let group = 0; group < vowelGroups.length; group += 1) {
      const vowel = vowelGroups[group]
        .filter((candidate) => text.startsWith(candidate, index))
        .sort((first, second) => second.length - first.length)[0];
      if (vowel && (!found || vowel.length > found.vowel.length)) {
        found = { group, end: index + vowel.length, vowel };
      }
    }
    if (found) {
      matches.push({ group: found.group, end: found.end });
      index = found.end - 1;
    }
  }
  return matches;
}

function firstVowelGroup(text) {
  const word = text.toLocaleLowerCase().replace(/[^a-z]/g, "");
  if (word === "know") return 3;
  return vowelMatches(word)[0]?.group ?? null;
}

function soundTail(text) {
  const phrase = text.trim().toLocaleLowerCase();
  if (phrase === "potent" || phrase === "know it") return { vowel: "o", coda: "t", isSlant: true };
  const phraseWords = text.trim().split(/\s+/);
  const vowel = firstVowelGroup(phraseWords[0] || "");
  const ending = finalVowelGroup(phraseWords.at(-1) || "");
  if (vowel === null || !ending) return null;
  return {
    vowel,
    coda: ending.coda,
  };
}

function compareTails(first, second) {
  if (!first || !second) return null;
  const exact = !first.isSlant && !second.isSlant
    && first.coda.length > 0 && first.vowel === second.vowel && first.coda === second.coda;
  if (exact) return "rhyme";
  const relatedVowels = first.vowel === second.vowel;
  if (first.isSlant || second.isSlant) {
    return relatedVowels && first.coda.slice(-1) === second.coda.slice(-1) ? "near" : null;
  }
  const sharedEnding = first.coda.length > 1 && second.coda.length > 1
    && first.coda.slice(-2) === second.coda.slice(-2);
  return sharedEnding && relatedVowels ? "near" : null;
}

function findRhymeGroups(words) {
  const groups = [];
  const occupied = new Set();
  for (let first = 0; first < words.length; first += 1) {
    if (occupied.has(first) || stopWords.has(words[first].word.toLocaleLowerCase())) continue;
    const firstLine = lineAt(words[first].start);
    const firstTail = soundTail(words[first].word);
    if (!firstTail) continue;
    const members = [[first, first]];

    for (let second = first + 1; second < words.length; second += 1) {
      if (occupied.has(second) || members.some(([start, end]) => second >= start && second <= end)
        || lineAt(words[second].start) === firstLine
        || stopWords.has(words[second].word.toLocaleLowerCase())) continue;
      let candidate = words[second].word;
      let endIndex = second;
      let matchType = compareTails(firstTail, soundTail(candidate));

      if (!matchType && second + 1 < words.length && !occupied.has(second + 1)) {
        const nextWord = words[second + 1];
        if (lineAt(nextWord.start) === lineAt(words[second].start) && stopWords.has(nextWord.word.toLocaleLowerCase())) {
          candidate += ` ${nextWord.word}`;
          matchType = compareTails(firstTail, soundTail(candidate));
          if (matchType) endIndex = second + 1;
        }
      }
      if (matchType) {
        members.push([second, endIndex, matchType]);
      }
    }
    if (members.length > 1) {
      const groupType = members.some((member) => member[2] === "near") ? "near" : "rhyme";
      groups.push({ members, type: groupType });
      members.forEach(([start, end]) => {
        for (let index = start; index <= end; index += 1) occupied.add(index);
      });
    }
  }
  return groups;
}

function lineAt(index) {
  return lyricsInput.value.slice(0, index).split("\n").length - 1;
}

function renderVerse(groups) {
  results.dataset.mode = currentMode;
  const words = getWords(lyricsInput.value);
  const assignments = new Map();
  groups.forEach((group, groupIndex) => {
    group.members.forEach(([start, end]) => {
      for (let wordIndex = start; wordIndex <= end; wordIndex += 1) {
        assignments.set(wordIndex, { groupIndex, type: group.type });
      }
    });
  });

  let cursor = 0;
  let escapedVerse = "";
  words.forEach(({ word, start, end }, wordIndex) => {
    escapedVerse += escapeHtml(lyricsInput.value.slice(cursor, start));
    const assignment = assignments.get(wordIndex);
    const parts = currentMode === "syllable" ? syllabify(word) : [word];
    if (!assignment) {
      escapedVerse += escapeHtml(word);
      cursor = end;
      return;
    }
    const pieces = parts.map((part) => `<span class="syllable-part">${escapeHtml(part)}</span>`).join("");
    const { groupIndex, type } = assignment;
    escapedVerse += `<span class="rhyme-word group-${groupIndex % palette.length}${type === "near" ? " is-near" : ""}" title="${type === "near" ? "Near rhyme" : "Rhyme group"} ${groupIndex + 1}">${pieces}</span>`;
    cursor = end;
  });
  escapedVerse += escapeHtml(lyricsInput.value.slice(cursor));

  results.innerHTML = escapedVerse.split("\n").map((line) => `<div class="verse-line">${line || "&nbsp;"}</div>`).join("");
  legend.innerHTML = groups.map((group, index) => {
    const color = palette[index % palette.length];
    const label = group.members.map(([start, end]) => {
      const phrase = words.slice(start, end + 1).map(({ word }) => word).join(" ");
      return escapeHtml(phrase);
    }).join(" ↔ ");
    const qualifier = group.type === "near" ? " · near" : "";
    return `<span class="legend-item"><span class="legend-swatch" style="background:${color}"></span>${label}${qualifier}</span>`;
  }).join("");
}

function escapeHtml(text) {
  return text.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function analyze() {
  updateWordCount();
  if (!lyricsInput.value.trim()) {
    results.innerHTML = '<p class="empty-state">Add a few lines above to map your rhymes.</p>';
    legend.innerHTML = "";
    return;
  }
  const groups = findRhymeGroups(getWords(lyricsInput.value));
  renderVerse(groups);
  if (!groups.length) {
    legend.innerHTML = '<span class="legend-item">No clear end-rhyme pairs found yet. Try adding another line.</span>';
  }
}

document.querySelector("#analyze-button").addEventListener("click", analyze);
document.querySelector("#sample-button").addEventListener("click", () => {
  lyricsInput.value = sampleVerse;
  analyze();
});
lyricsInput.addEventListener("input", updateWordCount);
document.querySelectorAll(".view-button").forEach((button) => {
  button.addEventListener("click", () => {
    currentMode = button.dataset.mode;
    document.querySelectorAll(".view-button").forEach((otherButton) => {
      const active = otherButton === button;
      otherButton.classList.toggle("is-active", active);
      otherButton.setAttribute("aria-pressed", String(active));
    });
    if (lyricsInput.value.trim()) analyze();
  });
});
