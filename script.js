const keys = document.querySelectorAll('.key');
const volumeControl = document.getElementById('volume');
const transposeControl = document.getElementById('transpose');
const octaveDownBtn = document.getElementById('octave-down');
const octaveUpBtn = document.getElementById('octave-up');
const labelToggleBtn = document.getElementById('label-toggle');
const recordBtn = document.getElementById('record-btn');
const playBtn = document.getElementById('play-btn');

const toggleBgBtn = document.getElementById('toggle-bg-btn');
const uploadBgInput = document.getElementById('upload-bg');
const bgVolumeControl = document.getElementById('bg-volume');
const bgAudio = document.getElementById('bg-audio');

let volume = volumeControl.value;
let currentTranspose = parseInt(transposeControl.value);
let currentOctaveShift = 0;
let labelMode = 'letters'; // 'letters' or 'sargam'

let isRecording = false;
let isPlaying = false;
let recordedNotes = [];
let recordingStartTime = 0;

// Web Audio API Context
let audioCtx;
const activeNodes = {};
const audioBuffers = {};

const sampleNotes = ['C4', 'Db4', 'D4', 'Eb4', 'E4', 'F4', 'Gb4', 'G4', 'Ab4', 'A4', 'Bb4', 'B4', 'C5'];
const allNotes = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
const sargamLabels = ["Sa", "re", "Re", "ga", "Ga", "ma", "Ma", "Pa", "dha", "Dha", "ni", "Ni"];

let audioInitialized = false;

// Initialize audio context and load samples
async function initAudio() {
    if (audioInitialized) return;
    audioInitialized = true;
    
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    
    for (let note of sampleNotes) {
        try {
            const response = await fetch(`sounds/${note}.wav`);
            const arrayBuffer = await response.arrayBuffer();
            const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);
            audioBuffers[note] = audioBuffer;
        } catch (e) {
            console.error(`Failed to load sample ${note}:`, e);
        }
    }
}

// Keymap based on data-key attributes
const keyMap = {};
keys.forEach(key => {
    const k = key.getAttribute('data-key').toLowerCase();
    keyMap[k] = key;
});

// Update labels based on mode
function updateLabels() {
    keys.forEach(key => {
        const span = key.querySelector('.label');
        if (labelMode === 'letters') {
            span.textContent = key.getAttribute('data-key');
        } else {
            const noteStr = key.getAttribute('data-note');
            const noteName = noteStr.slice(0, -1);
            const index = allNotes.indexOf(noteName);
            span.textContent = sargamLabels[index];
        }
    });
}

// Controls Listeners
volumeControl.addEventListener('input', (e) => volume = e.target.value);
transposeControl.addEventListener('change', (e) => {
    currentTranspose = parseInt(e.target.value);
});
octaveDownBtn.addEventListener('click', () => {
    currentOctaveShift--;
});
octaveUpBtn.addEventListener('click', () => {
    currentOctaveShift++;
});
labelToggleBtn.addEventListener('click', () => {
    labelMode = labelMode === 'letters' ? 'sargam' : 'letters';
    labelToggleBtn.textContent = labelMode === 'letters' ? 'Letters' : 'Sargam';
    updateLabels();
});

// Background Music Logic
bgVolumeControl.addEventListener('input', (e) => {
    bgAudio.volume = e.target.value;
});

toggleBgBtn.addEventListener('click', () => {
    if (bgAudio.paused) {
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

// Utility to calculate midi note
function getMidiNote(noteStr) {
    const note = noteStr.slice(0, -1);
    const octave = parseInt(noteStr.slice(-1));
    const index = allNotes.indexOf(note);
    return index + (octave + 1) * 12; // C3 is 48
}

// Synthesizer Logic
function startNote(noteKey, fromPlayback = false) {
    if (!audioInitialized) initAudio();
    if (!noteKey) return;

    const noteStr = noteKey.getAttribute('data-note');
    
    if (activeNodes[noteStr]) return; // Already playing

    noteKey.classList.add('active');

    if (isRecording && !fromPlayback) {
        recordedNotes.push({ type: 'start', key: noteKey, time: Date.now() - recordingStartTime });
    }

    if (!audioCtx) return;

    const originalMidi = getMidiNote(noteStr);
    const effectiveMidi = originalMidi + currentTranspose + currentOctaveShift * 12;

    // Map to a sample we have (C4 to B4 is 60 to 71, C5 is 72)
    let sampleMidi = effectiveMidi;
    let octaveDiff = 0;
    while (sampleMidi < 60) {
        sampleMidi += 12;
        octaveDiff -= 1;
    }
    while (sampleMidi > 71 && sampleMidi !== 72) {
        sampleMidi -= 12;
        octaveDiff += 1;
    }

    // Identify which sample to use
    let sampleName = "C4";
    if (sampleMidi === 72) {
        sampleName = "C5";
    } else {
        sampleName = allNotes[sampleMidi - 60] + "4";
    }

    const buffer = audioBuffers[sampleName];
    if (!buffer) return; // Sample not loaded yet

    const source = audioCtx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    
    // Loop the middle 50% of the sample, snapped to zero-crossings to avoid sharp clicks
    const channelData = buffer.getChannelData(0);
    let startSample = Math.floor(channelData.length * 0.25);
    let endSample = Math.floor(channelData.length * 0.75);

    // Find zero-crossing with positive slope for startSample
    while (startSample < channelData.length - 1 && !(channelData[startSample] <= 0 && channelData[startSample + 1] > 0)) {
        startSample++;
    }

    // Find zero-crossing with positive slope for endSample
    while (endSample < channelData.length - 1 && !(channelData[endSample] <= 0 && channelData[endSample + 1] > 0)) {
        endSample++;
    }

    source.loopStart = startSample / buffer.sampleRate;
    source.loopEnd = endSample / buffer.sampleRate;
    
    // Playback rate for octave shifting
    source.playbackRate.value = Math.pow(2, octaveDiff);

    const gainNode = audioCtx.createGain();

    // ADSR Envelope
    gainNode.gain.setValueAtTime(0, audioCtx.currentTime);
    gainNode.gain.linearRampToValueAtTime(volume, audioCtx.currentTime + 0.05);

    source.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    
    source.start(0);

    activeNodes[noteStr] = { source, gainNode };
}

function stopNote(noteKey, fromPlayback = false) {
    if (!noteKey) return;
    
    const noteStr = noteKey.getAttribute('data-note');
    noteKey.classList.remove('active');

    const activeNode = activeNodes[noteStr];
    if (activeNode) {
        const { source, gainNode } = activeNode;
        
        // Envelope Release
        gainNode.gain.cancelScheduledValues(audioCtx.currentTime);
        gainNode.gain.setValueAtTime(gainNode.gain.value, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.3);
        
        source.stop(audioCtx.currentTime + 0.3);
        
        delete activeNodes[noteStr];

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
