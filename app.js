/* AURA Premium Clock Application Logic */

// DOM Elements
const digitalTimeEl = document.getElementById('digital-time');
const digitalAmPmEl = document.getElementById('digital-ampm');
const digitalDateEl = document.getElementById('digital-date');

const hourHand = document.getElementById('hour-hand');
const minuteHand = document.getElementById('minute-hand');
const secondHand = document.getElementById('second-hand');

const themeToggleBtn = document.getElementById('theme-toggle');
const notificationBtn = document.getElementById('notification-btn');

// Tab Navigation
const tabButtons = document.querySelectorAll('.tab-btn');
const tabPanels = document.querySelectorAll('.tab-panel');

// Alarms
const alarmForm = document.getElementById('alarm-form');
const alarmHourInput = document.getElementById('alarm-hour');
const alarmMinuteInput = document.getElementById('alarm-minute');
const ampmSuggestEl = document.getElementById('ampm-suggest');
const alarmLabelInput = document.getElementById('alarm-label');
const alarmSoundSelect = document.getElementById('alarm-sound');
const soundTestBtn = document.getElementById('sound-test-btn');
const alarmVolumeInput = document.getElementById('alarm-volume');
const volumeValEl = document.getElementById('volume-val');
const alarmListContainer = document.getElementById('alarm-list');
const alarmCountEl = document.getElementById('alarm-count');

// Alarm Overlay
const alarmOverlay = document.getElementById('alarm-overlay');
const modalAlarmTime = document.getElementById('modal-alarm-time');
const modalAlarmLabel = document.getElementById('modal-alarm-label');
const alarmDismissBtn = document.getElementById('alarm-dismiss');
const alarmSnoozeBtn = document.getElementById('alarm-snooze');

// Timer
const timerDisplay = document.getElementById('timer-display');
const timerSetup = document.getElementById('timer-setup');
const timerHInput = document.getElementById('timer-h');
const timerMInput = document.getElementById('timer-m');
const timerSInput = document.getElementById('timer-s');
const timerStartBtn = document.getElementById('timer-start');
const timerPauseBtn = document.getElementById('timer-pause');
const timerResetBtn = document.getElementById('timer-reset');
const progressRingBar = document.querySelector('.progress-ring-bar');

// Stopwatch
const swMainEl = document.getElementById('sw-main');
const swMsEl = document.getElementById('sw-ms');
const swStartBtn = document.getElementById('sw-start');
const swPauseBtn = document.getElementById('sw-pause');
const swLapBtn = document.getElementById('sw-lap');
const swResetBtn = document.getElementById('sw-reset');
const lapListBody = document.getElementById('lap-list-body');
const swClearLapsBtn = document.getElementById('sw-clear-laps');
const noLapsInfo = document.getElementById('no-laps-info');


// STATE VARIABLES
let alarms = JSON.parse(localStorage.getItem('aura-alarms')) || [];
let activeRingingAlarm = null;
let snoozeTimerId = null;

// Audio Context (Lazy Initialized)
let audioCtx = null;
let activeSoundSources = [];
let ringingIntervalId = null;

// Timer State
let timerIntervalId = null;
let timerTotalSeconds = 0;
let timerRemainingSeconds = 0;
let isTimerPaused = false;

// Stopwatch State
let swIntervalId = null;
let swStartTime = 0;
let swElapsedTime = 0;
let swLaps = [];

// ==========================================
// 1. THEME & INITIALIZATION
// ==========================================

// Theme Switcher
themeToggleBtn.addEventListener('click', () => {
  const currentTheme = document.documentElement.getAttribute('data-theme');
  const newTheme = currentTheme === 'light' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', newTheme);
  localStorage.setItem('aura-theme', newTheme);
});

// Load saved theme
const savedTheme = localStorage.getItem('aura-theme') || 'dark';
document.documentElement.setAttribute('data-theme', savedTheme);

// Request / Check Notifications Permission
notificationBtn.addEventListener('click', async () => {
  if (!('Notification' in window)) {
    alert('이 브라우저는 데스크톱 알림을 지원하지 않습니다.');
    return;
  }
  
  if (Notification.permission === 'default') {
    const permission = await Notification.requestPermission();
    updateNotificationIcon(permission);
  } else if (Notification.permission === 'granted') {
    alert('이미 윈도우 알림 권한이 허용되어 있습니다.');
  } else {
    alert('알림 권한이 차단되어 있습니다. 브라우저 주소창 왼쪽의 설정 아이콘을 눌러 알림 권한을 허용해 주세요.');
  }
});

function updateNotificationIcon(permission) {
  const icon = notificationBtn.querySelector('i');
  if (permission === 'granted') {
    notificationBtn.classList.add('active');
    notificationBtn.title = "알림 활성화됨";
    icon.setAttribute('data-lucide', 'bell');
  } else {
    notificationBtn.classList.remove('active');
    notificationBtn.title = "알림 비활성화됨";
    icon.setAttribute('data-lucide', 'bell-off');
  }
  lucide.createIcons();
}

// Initial notification status check
if ('Notification' in window) {
  updateNotificationIcon(Notification.permission);
}

// Tab Switching
tabButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    tabButtons.forEach(b => b.classList.remove('active'));
    tabPanels.forEach(p => p.classList.remove('active'));
    
    btn.classList.add('active');
    const panelId = btn.getAttribute('data-tab');
    document.getElementById(panelId).classList.add('active');
  });
});

// ==========================================
// 2. AUDIO SYNTHESIZER ENGINE (Web Audio API)
// ==========================================

function initAudioContext() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
}

// Stop all active sound synthesis
function stopAllSynthesizedSounds() {
  activeSoundSources.forEach(source => {
    try {
      source.stop();
    } catch(e) {}
  });
  activeSoundSources = [];
}

// Play premium alarm tones using Web Audio API synthesis
function playSynthesizedTone(type, volumeValue = 0.8, duration = 1.0) {
  initAudioContext();
  
  const osc = audioCtx.createOscillator();
  const gainNode = audioCtx.createGain();
  
  osc.connect(gainNode);
  gainNode.connect(audioCtx.destination);
  
  const now = audioCtx.currentTime;
  gainNode.gain.setValueAtTime(0, now);
  
  if (type === 'chime') {
    // Elegant Melodic Chime (Multi-oscillator arpeggio)
    const baseFreqs = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
    baseFreqs.forEach((freq, index) => {
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      
      o.type = 'triangle';
      o.frequency.setValueAtTime(freq, now + (index * 0.15));
      
      g.gain.setValueAtTime(0, now + (index * 0.15));
      g.gain.linearRampToValueAtTime(volumeValue * 0.4, now + (index * 0.15) + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, now + (index * 0.15) + 1.2);
      
      o.connect(g);
      g.connect(audioCtx.destination);
      
      o.start(now + (index * 0.15));
      o.stop(now + (index * 0.15) + 1.5);
      activeSoundSources.push(o);
    });
    return;
  }
  
  if (type === 'classic') {
    // Classic Retro Pulsing Alarm Beep
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(880, now); // A5 high beep
    
    // Quick Fade in
    gainNode.gain.linearRampToValueAtTime(volumeValue * 0.3, now + 0.02);
    // Beep cuts abruptly
    gainNode.gain.setValueAtTime(volumeValue * 0.3, now + duration - 0.05);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    
    osc.start(now);
    osc.stop(now + duration);
    activeSoundSources.push(osc);
  }
  
  else if (type === 'echo') {
    // Dreamy Ethereal Echo Synthesizer
    osc.type = 'sine';
    osc.frequency.setValueAtTime(329.63, now); // E4
    
    // Add subharmonic oscillator
    const subOsc = audioCtx.createOscillator();
    const subGain = audioCtx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(440, now); // A4
    subOsc.connect(subGain);
    subGain.connect(audioCtx.destination);
    
    subGain.gain.setValueAtTime(0, now);
    subGain.gain.linearRampToValueAtTime(volumeValue * 0.25, now + 0.1);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + duration * 1.5);
    
    gainNode.gain.linearRampToValueAtTime(volumeValue * 0.35, now + 0.15);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    
    osc.start(now);
    osc.stop(now + duration);
    subOsc.start(now);
    subOsc.stop(now + duration * 1.5);
    
    activeSoundSources.push(osc, subOsc);
  }
  
  else if (type === 'pulsing') {
    // Futuristic Arpeggiator (Sci-Fi Pulsing Theme)
    const notes = [440, 554.37, 659.25, 880]; // A4, C#5, E5, A5
    notes.forEach((freq, index) => {
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      
      o.type = 'square';
      o.frequency.setValueAtTime(freq, now + (index * 0.08));
      
      // Fast pitch vibrato
      o.frequency.linearRampToValueAtTime(freq + 10, now + (index * 0.08) + 0.04);
      
      g.gain.setValueAtTime(0, now + (index * 0.08));
      g.gain.linearRampToValueAtTime(volumeValue * 0.15, now + (index * 0.08) + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + (index * 0.08) + 0.25);
      
      o.connect(g);
      g.connect(audioCtx.destination);
      
      o.start(now + (index * 0.08));
      o.stop(now + (index * 0.08) + 0.3);
      activeSoundSources.push(o);
    });
  }
}

// Sound Volume Slider display
alarmVolumeInput.addEventListener('input', (e) => {
  volumeValEl.textContent = e.target.value;
});

// Sound Test button handler
let soundTestTimeout = null;
soundTestBtn.addEventListener('click', () => {
  stopAllSynthesizedSounds();
  if (soundTestTimeout) clearTimeout(soundTestTimeout);
  
  const soundType = alarmSoundSelect.value;
  const volume = alarmVolumeInput.value / 100;
  
  // Visual feedback: icon change
  const icon = soundTestBtn.querySelector('i');
  icon.setAttribute('data-lucide', 'square');
  lucide.createIcons();
  
  playSynthesizedTone(soundType, volume, 1.2);
  
  soundTestTimeout = setTimeout(() => {
    icon.setAttribute('data-lucide', 'play');
    lucide.createIcons();
  }, 1500);
});

// ==========================================
// 3. REALTIME CLOCK ENGINE
// ==========================================

function updateClock() {
  const now = new Date();
  
  // Get time pieces
  let hours = now.getHours();
  const minutes = now.getMinutes();
  const seconds = now.getSeconds();
  const milliseconds = now.getMilliseconds();
  
  // 1. Digital Clock Update
  const ampm = hours >= 12 ? 'PM' : 'AM';
  const displayHours = String(hours % 12 || 12).padStart(2, '0');
  const displayMinutes = String(minutes).padStart(2, '0');
  const displaySeconds = String(seconds).padStart(2, '0');
  
  digitalTimeEl.textContent = `${displayHours}:${displayMinutes}:${displaySeconds}`;
  digitalAmPmEl.textContent = ampm;
  
  // Format Date in Korean
  const daysOfWeek = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];
  const formattedDate = `${now.getFullYear()}년 ${now.getMonth() + 1}월 ${now.getDate()}일 ${daysOfWeek[now.getDay()]}`;
  digitalDateEl.textContent = formattedDate;
  
  // 2. Analog Clock Hand Rotations
  // Sweep/Springy effect calculations
  const secondDegrees = ((seconds + milliseconds / 1000) * 6);
  const minuteDegrees = ((minutes * 6) + (seconds * 0.1));
  const hourDegrees = (((hours % 12) * 30) + (minutes * 0.5));
  
  secondHand.setAttribute('transform', `rotate(${secondDegrees}, 100, 100)`);
  minuteHand.setAttribute('transform', `rotate(${minuteDegrees}, 100, 100)`);
  hourHand.setAttribute('transform', `rotate(${hourDegrees}, 100, 100)`);
  
  // 3. Check Alarms at precisely 00 milliseconds of every second
  if (milliseconds < 50) {
    checkAlarmTrigger(now);
  }
  
  requestAnimationFrame(updateClock);
}

// Start Clock immediately
requestAnimationFrame(updateClock);

// ==========================================
// 4. MULTIPLE ALARM MANAGER
// ==========================================

// Display AM/PM Suggestion based on user inputs
function updateAmpmSuggestion() {
  const h = parseInt(alarmHourInput.value);
  const m = parseInt(alarmMinuteInput.value);
  if (isNaN(h) || isNaN(m)) {
    ampmSuggestEl.textContent = '올바른 시간을 입력해 주세요.';
    return;
  }
  
  const cleanH = Math.min(23, Math.max(0, h));
  const cleanM = Math.min(59, Math.max(0, m));
  
  const ampmStr = cleanH >= 12 ? '오후' : '오전';
  const showH = cleanH % 12 || 12;
  const showM = String(cleanM).padStart(2, '0');
  
  ampmSuggestEl.textContent = `${ampmStr} ${showH}:${showM}`;
}

alarmHourInput.addEventListener('input', updateAmpmSuggestion);
alarmMinuteInput.addEventListener('input', updateAmpmSuggestion);

// Handle Form Submission
alarmForm.addEventListener('submit', (e) => {
  e.preventDefault();
  
  const hour = Math.min(23, Math.max(0, parseInt(alarmHourInput.value)));
  const minute = Math.min(59, Math.max(0, parseInt(alarmMinuteInput.value)));
  const label = alarmLabelInput.value.trim() || '알람';
  const sound = alarmSoundSelect.value;
  const volume = alarmVolumeInput.value / 100;
  
  // Gather selected days
  const checkedDays = [];
  document.querySelectorAll('.repeat-days input[type="checkbox"]:checked').forEach(cb => {
    checkedDays.push(parseInt(cb.value));
  });
  
  const newAlarm = {
    id: Date.now().toString(),
    hour,
    minute,
    label,
    repeatDays: checkedDays,
    sound,
    volume,
    active: true
  };
  
  alarms.push(newAlarm);
  saveAlarms();
  renderAlarms();
  
  // Reset fields
  alarmHourInput.value = '';
  alarmMinuteInput.value = '';
  alarmLabelInput.value = '';
  ampmSuggestEl.textContent = '오전 10:30';
  document.querySelectorAll('.repeat-days input[type="checkbox"]').forEach(cb => cb.checked = false);
});

// Save Alarms to LocalStorage
function saveAlarms() {
  localStorage.setItem('aura-alarms', JSON.stringify(alarms));
}

// Render Alarms
function renderAlarms() {
  alarmListContainer.innerHTML = '';
  
  if (alarms.length === 0) {
    alarmListContainer.innerHTML = `
      <div class="no-items">
        <i data-lucide="info"></i>
        <p>등록된 알람이 없습니다.<br>새로운 알람을 추가해 보세요.</p>
      </div>
    `;
    alarmCountEl.textContent = '0';
    lucide.createIcons();
    return;
  }
  
  alarmCountEl.textContent = alarms.length;
  
  // Sort alarms chronologically
  const sortedAlarms = [...alarms].sort((a, b) => {
    if (a.hour !== b.hour) return a.hour - b.hour;
    return a.minute - b.minute;
  });
  
  sortedAlarms.forEach(alarm => {
    const cleanHour = alarm.hour % 12 || 12;
    const cleanMinute = String(alarm.minute).padStart(2, '0');
    const ampmStr = alarm.hour >= 12 ? 'PM' : 'AM';
    
    // Formatting repeat days
    const dayNames = ['일', '월', '화', '수', '목', '금', '토'];
    let repeatStr = '';
    if (alarm.repeatDays.length === 7) {
      repeatStr = '매일';
    } else if (alarm.repeatDays.length === 0) {
      repeatStr = '반복 없음';
    } else {
      repeatStr = alarm.repeatDays.map(d => dayNames[d]).join(', ');
    }
    
    const alarmItem = document.createElement('div');
    alarmItem.className = `alarm-item ${alarm.active ? '' : 'disabled'}`;
    alarmItem.setAttribute('data-id', alarm.id);
    
    alarmItem.innerHTML = `
      <div class="alarm-info-block">
        <div class="alarm-item-time">
          ${String(cleanHour).padStart(2, '0')}:${cleanMinute} <span>${ampmStr}</span>
        </div>
        <div class="alarm-item-meta">
          <span class="alarm-item-label">${escapeHtml(alarm.label)}</span>
          <span class="alarm-item-days">• ${repeatStr}</span>
        </div>
      </div>
      <div class="alarm-item-actions">
        <label class="switch">
          <input type="checkbox" ${alarm.active ? 'checked' : ''} class="toggle-active-btn">
          <span class="slider"></span>
        </label>
        <button class="delete-alarm-btn" title="삭제">
          <i data-lucide="trash-2"></i>
        </button>
      </div>
    `;
    
    // Event listeners
    alarmItem.querySelector('.toggle-active-btn').addEventListener('change', (e) => {
      toggleAlarmActive(alarm.id, e.target.checked);
    });
    
    alarmItem.querySelector('.delete-alarm-btn').addEventListener('click', () => {
      deleteAlarm(alarm.id);
    });
    
    alarmListContainer.appendChild(alarmItem);
  });
  
  lucide.createIcons();
}

function toggleAlarmActive(id, isActive) {
  alarms = alarms.map(alarm => {
    if (alarm.id === id) {
      return { ...alarm, active: isActive };
    }
    return alarm;
  });
  saveAlarms();
  renderAlarms();
}

function deleteAlarm(id) {
  alarms = alarms.filter(alarm => alarm.id !== id);
  saveAlarms();
  renderAlarms();
}

function escapeHtml(unsafe) {
  return unsafe
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// Initial render
renderAlarms();

// ==========================================
// 5. ALARM TRIGGER ENGINE (Web Notification + Audio loop)
// ==========================================

function checkAlarmTrigger(now) {
  const currentHour = now.getHours();
  const currentMinute = now.getMinutes();
  const currentSecond = now.getSeconds();
  const currentDay = now.getDay();
  
  // We trigger alarms strictly at second 0
  if (currentSecond !== 0) return;
  
  // Check active ringing alarms
  alarms.forEach(alarm => {
    if (!alarm.active) return;
    
    if (alarm.hour === currentHour && alarm.minute === currentMinute) {
      // Check repeat days
      if (alarm.repeatDays.length === 0 || alarm.repeatDays.includes(currentDay)) {
        triggerAlarm(alarm);
      }
    }
  });
}

function triggerAlarm(alarm) {
  // If an alarm is already ringing, ignore or chain
  if (activeRingingAlarm) return;
  
  activeRingingAlarm = alarm;
  
  // 1. Digital Display set up
  const cleanHour = alarm.hour % 12 || 12;
  const cleanMinute = String(alarm.minute).padStart(2, '0');
  const ampmStr = alarm.hour >= 12 ? '오후' : '오전';
  
  modalAlarmTime.textContent = `${ampmStr} ${cleanHour}:${cleanMinute}`;
  modalAlarmLabel.textContent = alarm.label;
  
  // 2. Open overlay modal
  alarmOverlay.classList.remove('hide');
  
  // 3. Play Looping Synth Alarm Tone
  initAudioContext();
  stopAllSynthesizedSounds();
  
  // Ring continuously
  playSynthesizedTone(alarm.sound, alarm.volume, 1.3);
  ringingIntervalId = setInterval(() => {
    playSynthesizedTone(alarm.sound, alarm.volume, 1.3);
  }, 2000);
  
  // 4. Send OS Push Notification
  if ('Notification' in window && Notification.permission === 'granted') {
    const notify = new Notification('🔔 AURA 알람이 울립니다!', {
      body: `[${alarm.label}] 설정하신 시간(${ampmStr} ${cleanHour}:${cleanMinute})이 되었습니다.`,
      icon: 'assets/bell.png', // Optional icon path
      requireInteraction: true
    });
    
    notify.onclick = () => {
      window.focus();
      dismissActiveAlarm();
    };
  }
}

// Dismiss active alarm
function dismissActiveAlarm() {
  if (!activeRingingAlarm) return;
  
  // Stop sounds and clear ringing loop
  clearInterval(ringingIntervalId);
  ringingIntervalId = null;
  stopAllSynthesizedSounds();
  
  // Deactivate 1-time alarm (no repeat days)
  if (activeRingingAlarm.repeatDays.length === 0) {
    toggleAlarmActive(activeRingingAlarm.id, false);
  }
  
  activeRingingAlarm = null;
  alarmOverlay.classList.add('hide');
}

alarmDismissBtn.addEventListener('click', dismissActiveAlarm);

// Snooze active alarm (Ring again in 5 minutes)
alarmSnoozeBtn.addEventListener('click', () => {
  if (!activeRingingAlarm) return;
  
  const originAlarm = { ...activeRingingAlarm };
  
  // Dismiss current ring
  dismissActiveAlarm();
  
  // Setup 5 minutes snooze alarm
  const snoozeTime = new Date();
  snoozeTime.setMinutes(snoozeTime.getMinutes() + 5);
  
  const snoozeAlarm = {
    id: 'snooze_' + Date.now(),
    hour: snoozeTime.getHours(),
    minute: snoozeTime.getMinutes(),
    label: `${originAlarm.label} (스누즈됨)`,
    repeatDays: [], // 1-time trigger
    sound: originAlarm.sound,
    volume: originAlarm.volume,
    active: true
  };
  
  alarms.push(snoozeAlarm);
  saveAlarms();
  renderAlarms();
  
  alert(`알람이 5분 뒤(${snoozeAlarm.hour}:${String(snoozeAlarm.minute).padStart(2,'0')})에 다시 울리도록 미루어졌습니다.`);
});

// ==========================================
// 6. TIMER CONTROL ENGINE
// ==========================================

// Circle progress rings calculations
function setTimerProgress(percent) {
  const offset = 628 - (percent * 628);
  progressRingBar.style.strokeDashoffset = offset;
}

// Preset circle progress ring background full
setTimerProgress(1.0);

timerStartBtn.addEventListener('click', () => {
  initAudioContext();
  
  if (timerIntervalId && !isTimerPaused) return; // Already running
  
  if (isTimerPaused) {
    // Resume Timer
    isTimerPaused = false;
    timerStartBtn.classList.add('hide');
    timerPauseBtn.classList.remove('hide');
    startTimerInterval();
    return;
  }
  
  // Initialize new timer
  const h = parseInt(timerHInput.value) || 0;
  const m = parseInt(timerMInput.value) || 0;
  const s = parseInt(timerSInput.value) || 0;
  
  timerTotalSeconds = (h * 3600) + (m * 60) + s;
  
  if (timerTotalSeconds <= 0) {
    alert('올바른 타이머 시간을 설정해 주세요.');
    return;
  }
  
  timerRemainingSeconds = timerTotalSeconds;
  
  // Visual Switch Setup to running Mode
  timerSetup.classList.add('hide');
  timerStartBtn.classList.add('hide');
  timerPauseBtn.classList.remove('hide');
  
  updateTimerDisplay();
  startTimerInterval();
});

timerPauseBtn.addEventListener('click', () => {
  clearInterval(timerIntervalId);
  timerIntervalId = null;
  isTimerPaused = true;
  timerPauseBtn.classList.add('hide');
  timerStartBtn.classList.remove('hide');
});

timerResetBtn.addEventListener('click', resetTimer);

function startTimerInterval() {
  timerIntervalId = setInterval(() => {
    timerRemainingSeconds--;
    
    updateTimerDisplay();
    
    const percentLeft = timerRemainingSeconds / timerTotalSeconds;
    setTimerProgress(percentLeft);
    
    if (timerRemainingSeconds <= 0) {
      triggerTimerCompletion();
    }
  }, 1000);
}

function updateTimerDisplay() {
  const h = Math.floor(timerRemainingSeconds / 3600);
  const m = Math.floor((timerRemainingSeconds % 3600) / 60);
  const s = timerRemainingSeconds % 60;
  
  timerDisplay.textContent = `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
}

function resetTimer() {
  clearInterval(timerIntervalId);
  timerIntervalId = null;
  isTimerPaused = false;
  timerTotalSeconds = 0;
  timerRemainingSeconds = 0;
  
  setTimerProgress(1.0);
  timerDisplay.textContent = '00:00:00';
  
  timerSetup.classList.remove('hide');
  timerStartBtn.classList.remove('hide');
  timerPauseBtn.classList.add('hide');
}

function triggerTimerCompletion() {
  resetTimer();
  
  // Play Melodic Completion Synth Sound
  initAudioContext();
  playSynthesizedTone('chime', 0.9, 2.0);
  
  // Notification pop up
  if ('Notification' in window && Notification.permission === 'granted') {
    new Notification('⌛ 타이머 완료!', {
      body: '설정한 타이머가 만료되었습니다.',
      icon: 'assets/hourglass.png'
    });
  } else {
    alert('⌛ 타이머가 완료되었습니다!');
  }
}

// ==========================================
// 7. HIGH-PRECISION STOPWATCH ENGINE
// ==========================================

swStartBtn.addEventListener('click', () => {
  initAudioContext();
  
  swStartTime = Date.now() - swElapsedTime;
  swIntervalId = requestAnimationFrame(updateStopwatch);
  
  swStartBtn.classList.add('hide');
  swPauseBtn.classList.remove('hide');
  swLapBtn.disabled = false;
});

swPauseBtn.addEventListener('click', () => {
  cancelAnimationFrame(swIntervalId);
  swIntervalId = null;
  swElapsedTime = Date.now() - swStartTime;
  
  swPauseBtn.classList.add('hide');
  swStartBtn.classList.remove('hide');
  swLapBtn.disabled = true;
});

swResetBtn.addEventListener('click', () => {
  cancelAnimationFrame(swIntervalId);
  swIntervalId = null;
  swStartTime = 0;
  swElapsedTime = 0;
  swLaps = [];
  
  swMainEl.textContent = '00:00:00';
  swMsEl.textContent = '.00';
  
  swStartBtn.classList.remove('hide');
  swPauseBtn.classList.add('hide');
  swLapBtn.disabled = true;
  
  renderLaps();
});

swLapBtn.addEventListener('click', () => {
  const currentLapTime = swElapsedTime;
  swLaps.unshift(currentLapTime); // Add new lap to top
  renderLaps();
});

swClearLapsBtn.addEventListener('click', () => {
  swLaps = [];
  renderLaps();
});

function updateStopwatch() {
  swElapsedTime = Date.now() - swStartTime;
  
  const totalMs = swElapsedTime;
  const h = Math.floor(totalMs / 3600000);
  const m = Math.floor((totalMs % 3600000) / 60000);
  const s = Math.floor((totalMs % 60000) / 1000);
  const ms = Math.floor((totalMs % 1000) / 10); // Display 2 digits
  
  swMainEl.textContent = `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
  swMsEl.textContent = `.${String(ms).padStart(2,'0')}`;
  
  if (swIntervalId) {
    swIntervalId = requestAnimationFrame(updateStopwatch);
  }
}

function renderLaps() {
  lapListBody.innerHTML = '';
  
  if (swLaps.length === 0) {
    noLapsInfo.classList.remove('hide');
    swClearLapsBtn.classList.add('hide');
    return;
  }
  
  noLapsInfo.classList.add('hide');
  swClearLapsBtn.classList.remove('hide');
  
  swLaps.forEach((lapTime, index) => {
    const lapNum = swLaps.length - index;
    
    // Calculate Lap Duration (Difference between this lap and previous lap)
    let lapDiff = lapTime;
    if (index < swLaps.length - 1) {
      lapDiff = lapTime - swLaps[index + 1];
    }
    
    const formattedLap = formatMsToTime(lapDiff);
    const formattedCumulative = formatMsToTime(lapTime);
    
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td># ${lapNum}</td>
      <td>${formattedLap}</td>
      <td>${formattedCumulative}</td>
    `;
    lapListBody.appendChild(tr);
  });
}

function formatMsToTime(totalMs) {
  const h = Math.floor(totalMs / 3600000);
  const m = Math.floor((totalMs % 3600000) / 60000);
  const s = Math.floor((totalMs % 60000) / 1000);
  const ms = Math.floor((totalMs % 1000) / 10);
  
  return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}.${String(ms).padStart(2,'0')}`;
}
