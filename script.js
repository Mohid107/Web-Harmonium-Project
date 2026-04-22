const keys = document.querySelectorAll('.key');
const volumeControl = document.getElementById('volume');
const toneControl = document.getElementById('tone');
const recordBtn = document.getElementById('record-btn');
const playBtn = document.getElementById('play-btn');

const toggleBgBtn = document.getElementById('toggle-bg-btn');
const uploadBgInput = document.getElementById('upload-bg');
const bgVolumeControl = document.getElementById('bg-volume');
const bgAudio = document.getElementById('bg-audio');

let volume = volumeControl.value;
let currentTone = toneControl.value;
let isRecording = false;
let isPlaying = false;
let recordedNotes = [];
let recordingStartTime = 0;

// Web Audio API Context
let audioCtx;
const activeOscillators = {};

// Note frequencies from C3 to C5
const noteFrequencies = {
    "C3": 130.81, "Db3": 138.59, "D3": 146.83, "Eb3": 155.56, "E3": 164.81, "F3": 174.61, "Gb3": 185.00, "G3": 196.00, "Ab3": 207.65, "A3": 220.00, "Bb3": 233.08, "B3": 246.94,
    "C4": 261.63, "Db4": 277.18, "D4": 293.66, "Eb4": 311.13, "E4": 329.63, "F4": 349.23, "Gb4": 369.99, "G4": 392.00, "Ab4": 415.30, "A4": 440.00, "Bb4": 466.16, "B4": 493.88,
    "C5": 523.25
};

// Initialize audio context on first interaction
function initAudio() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
}

// Keymap based on data-key attributes
const keyMap = {};
keys.forEach(key => {
    const k = key.getAttribute('data-key').toLowerCase();
    keyMap[k] = key;
});

// Controls Listeners
volumeControl.addEventListener('input', (e) => volume = e.target.value);
toneControl.addEventListener('change', (e) => currentTone = e.target.value);

// Background Music Logic
bgVolumeControl.addEventListener('input', (e) => {
    bgAudio.volume = e.target.value;
});

toggleBgBtn.addEventListener('click', () => {
    if (bgAudio.paused) {
        // If no src is set, use a placeholder or alert user
        if (!bgAudio.src) {
            alert("Please upload a background track first!");
            return;
        }
        bgAudio.play();
        toggleBgBtn.textContent = 'Stop Beat';
        toggleBgBtn.classList.add('playing');
    } else {
        bgAudio.pause();
        toggleBgBtn.textContent = 'Play Beat';
        toggleBgBtn.classList.remove('playing');
    }
});

uploadBgInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
        const objectURL = URL.createObjectURL(file);
        bgAudio.src = objectURL;
        bgAudio.volume = bgVolumeControl.value;
        bgAudio.play();
        toggleBgBtn.textContent = 'Stop Beat';
        toggleBgBtn.classList.add('playing');
    }
});

// Synthesizer Logic
function startNote(noteKey, fromPlayback = false) {
    initAudio();
    if (!noteKey) return;

    const note = noteKey.getAttribute('data-note');
    const freq = noteFrequencies[note];
    
    // Don't restart if already playing
    if (activeOscillators[note]) return;

    noteKey.classList.add('active');

    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();

    oscillator.type = currentTone;
    oscillator.frequency.setValueAtTime(freq, audioCtx.currentTime);

    // Envelope (Attack)
    gainNode.gain.setValueAtTime(0, audioCtx.currentTime);
    gainNode.gain.linearRampToValueAtTime(volume, audioCtx.currentTime + 0.05);

    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    
    oscillator.start();

    activeOscillators[note] = { oscillator, gainNode };

    if (isRecording && !fromPlayback) {
        recordedNotes.push({ type: 'start', key: noteKey, time: Date.now() - recordingStartTime });
    }
}

function stopNote(noteKey, fromPlayback = false) {
    if (!noteKey) return;
    
    const note = noteKey.getAttribute('data-note');
    noteKey.classList.remove('active');

    const activeNode = activeOscillators[note];
    if (activeNode) {
        const { oscillator, gainNode } = activeNode;
        
        // Envelope (Release)
        gainNode.gain.cancelScheduledValues(audioCtx.currentTime);
        gainNode.gain.setValueAtTime(gainNode.gain.value, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.1);
        
        oscillator.stop(audioCtx.currentTime + 0.1);
        
        delete activeOscillators[note];

        if (isRecording && !fromPlayback) {
            recordedNotes.push({ type: 'stop', key: noteKey, time: Date.now() - recordingStartTime });
        }
    }
}

// Mouse Events
keys.forEach(key => {
    key.addEventListener('mousedown', () => startNote(key));
    key.addEventListener('mouseup', () => stopNote(key));
    key.addEventListener('mouseleave', () => stopNote(key));
    
    // Touch Events for mobile
    key.addEventListener('touchstart', (e) => {
        e.preventDefault();
        startNote(key);
    });
    key.addEventListener('touchend', (e) => {
        e.preventDefault();
        stopNote(key);
    });
});

// Keyboard Events
document.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const keyElement = keyMap[e.key.toLowerCase()];
    if (keyElement) startNote(keyElement);
});

document.addEventListener('keyup', (e) => {
    const keyElement = keyMap[e.key.toLowerCase()];
    if (keyElement) stopNote(keyElement);
});

// Record Feature
recordBtn.addEventListener('click', () => {
    if (isPlaying) return;

    isRecording = !isRecording;
    
    if (isRecording) {
        recordedNotes = [];
        recordingStartTime = Date.now();
        recordBtn.textContent = 'Stop Recording';
        recordBtn.classList.add('recording');
        playBtn.disabled = true;
    } else {
        recordBtn.textContent = 'Record';
        recordBtn.classList.remove('recording');
        if (recordedNotes.length > 0) {
            playBtn.disabled = false;
        }
    }
});

// Playback Feature
playBtn.addEventListener('click', () => {
    if (isRecording || recordedNotes.length === 0 || isPlaying) return;
    
    isPlaying = true;
    playBtn.textContent = 'Playing...';
    playBtn.classList.add('playing');
    recordBtn.disabled = true;

    recordedNotes.forEach(noteEvent => {
        setTimeout(() => {
            if (noteEvent.type === 'start') {
                startNote(noteEvent.key, true);
            } else {
                stopNote(noteEvent.key, true);
            }
        }, noteEvent.time);
    });

    const lastNoteTime = recordedNotes[recordedNotes.length - 1].time;
    setTimeout(() => {
        isPlaying = false;
        playBtn.textContent = 'Play';
        playBtn.classList.remove('playing');
        recordBtn.disabled = false;
    }, lastNoteTime + 200);
});
