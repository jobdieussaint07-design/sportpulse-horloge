const clockElement = document.getElementById('clock');
const dateElement = document.getElementById('date');
const statusElement = document.getElementById('status');
const intervalSelect = document.getElementById('interval');
const voiceSelect = document.getElementById('voice');
const toggleButton = document.getElementById('toggleAnnouncements');
const speakNowButton = document.getElementById('speakNow');

let announcementsEnabled = localStorage.getItem('sportpulseAnnouncementsEnabled') === 'true';
let nextAnnouncementAt = null;
let voices = [];

const timeFormatter = new Intl.DateTimeFormat('fr-FR', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23'
});
const dateFormatter = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric'
});
const shortTimeFormatter = new Intl.DateTimeFormat('fr-FR', {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23'
});

function updateClock() {
  const now = new Date();
  clockElement.textContent = timeFormatter.format(now);
  dateElement.textContent = dateFormatter.format(now);

  if (announcementsEnabled && now >= nextAnnouncementAt) {
    announceTime();
    scheduleNextAnnouncement(now);
  }
}

function getSpokenTime(date) {
  const hours = date.getHours();
  const minutes = date.getMinutes();
  if (minutes === 0) {
    return `Il est ${hours} heure${hours > 1 ? 's' : ''}.`;
  }
  return `Il est ${hours} heure${hours > 1 ? 's' : ''} ${minutes}.`;
}

function announceTime() {
  if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) {
    statusElement.textContent = 'La synthèse vocale n’est pas prise en charge par ce navigateur.';
    statusElement.className = 'status error';
    announcementsEnabled = false;
    updateToggleButton();
    return;
  }

  const utterance = new SpeechSynthesisUtterance(getSpokenTime(new Date()));
  utterance.lang = 'fr-FR';
  utterance.rate = 0.95;
  const selectedVoice = voices[Number(voiceSelect.value)];
  if (selectedVoice) {
    utterance.voice = selectedVoice;
  }
  utterance.onerror = (event) => {
    statusElement.textContent = `Impossible de lire l’heure : ${event.error}.`;
    statusElement.className = 'status error';
  };
  window.speechSynthesis.speak(utterance);
}

function scheduleNextAnnouncement(from) {
  const intervalMinutes = Number(intervalSelect.value);
  const next = new Date(from);
  next.setSeconds(0, 0);
  const minutesUntilNext = intervalMinutes - (next.getMinutes() % intervalMinutes);
  next.setMinutes(next.getMinutes() + minutesUntilNext);
  nextAnnouncementAt = next;
  statusElement.textContent = `Prochaine annonce à ${shortTimeFormatter.format(next)}.`;
  statusElement.className = 'status active';
}

function updateToggleButton() {
  toggleButton.textContent = announcementsEnabled ? 'Désactiver les annonces' : 'Activer les annonces';
  toggleButton.classList.toggle('stop', announcementsEnabled);
  toggleButton.setAttribute('aria-pressed', String(announcementsEnabled));
}

function loadVoices() {
  if (!('speechSynthesis' in window)) {
    return;
  }
  voices = window.speechSynthesis.getVoices();
  const frenchVoices = voices
    .map((voice, index) => ({ voice, index }))
    .filter(({ voice }) => voice.lang.toLowerCase().startsWith('fr'));

  voiceSelect.replaceChildren(new Option('Voix française par défaut', ''));
  frenchVoices.forEach(({ voice, index }) => {
    voiceSelect.add(new Option(`${voice.name} (${voice.lang})`, String(index)));
  });
}

toggleButton.addEventListener('click', () => {
  if (!announcementsEnabled && (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window))) {
    statusElement.textContent = 'La synthèse vocale n’est pas prise en charge par ce navigateur.';
    statusElement.className = 'status error';
    return;
  }
  announcementsEnabled = !announcementsEnabled;
  localStorage.setItem('sportpulseAnnouncementsEnabled', String(announcementsEnabled));
  updateToggleButton();
  if (announcementsEnabled) {
    scheduleNextAnnouncement(new Date());
  } else {
    nextAnnouncementAt = null;
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    statusElement.textContent = 'Annonces désactivées';
    statusElement.className = 'status';
  }
});

speakNowButton.addEventListener('click', announceTime);

intervalSelect.addEventListener('change', () => {
  if (announcementsEnabled) {
    scheduleNextAnnouncement(new Date());
  }
});

if ('speechSynthesis' in window) {
  loadVoices();
  window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
}

updateClock();
window.setInterval(updateClock, 1000);

updateToggleButton();
if (announcementsEnabled) {
  scheduleNextAnnouncement(new Date());
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      statusElement.textContent = 'Mode hors ligne indisponible.';
      statusElement.className = 'status error';
    });
  });
}
