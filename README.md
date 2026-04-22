# Digital Harmonium Simulator

## What is this project?
The Digital Harmonium Simulator is an interactive, browser-based musical instrument that brings the experience of playing a harmonium or synthesizer to the web. Designed with modern aesthetics and built entirely using vanilla web technologies, it offers a seamless, zero-installation platform for music enthusiasts, students, and producers to play, record, and experiment with sound directly from their browser.

## What it does
- **Two-Octave Keyboard:** Features a fully playable 25-key interface (C3 to C5) that responds to both mouse clicks (and touch) as well as mapped computer keyboard strokes.
- **Infinite Sustain & Synthesis:** Utilizing the Web Audio API, the application generates sound in real-time. Notes sustain continuously as long as a key is held down and decay naturally when released.
- **Customizable Tones:** Users can dynamically switch between different waveforms (Sine, Triangle, Sawtooth, Square) to emulate various instruments ranging from soft pianos to classic organs and synths.
- **Recording & Playback:** Includes a built-in state machine allowing users to record their keystrokes and play back their musical sequences automatically.
- **Background Music Engine:** Allows users to upload their own audio files to loop as a background beat while they play the harmonium over it. 

## Benefits
- **Accessibility:** Runs entirely in any modern web browser without the need for downloading heavy software or third-party plugins.
- **Zero Latency:** By using the Web Audio API to synthesize oscillators rather than loading large audio files, the instrument achieves near-zero latency, which is critical for musical timing.
- **Educational Value:** Serves as an excellent tool for understanding music theory, testing chord progressions, and learning how different oscillator waveforms affect sound timbre.
- **Highly Responsive UI:** The glassmorphism design and micro-animations provide tactile, satisfying feedback that feels premium and engaging across desktop and mobile devices.

## Development Strategy
The project was built using a progressive enhancement strategy focusing on performance, modularity, and zero dependencies:
1. **Core UI Foundation (HTML/CSS):** The layout was constructed using CSS Flexbox for the keyboard to ensure proper scaling. A modern "glassmorphism" aesthetic was achieved using CSS backdrop filters, gradients, and subtle box-shadows.
2. **Audio Architecture (JavaScript):** Rather than using the DOM `<audio>` tag which struggles with overlapping notes and sustain, the application implements the **Web Audio API**. This involves initializing an `AudioContext`, mapping frequencies to individual keys, and using `OscillatorNode` and `GainNode` to manage Attack, Sustain, and Release (ASR) envelopes.
3. **Event Mapping:** Logic was implemented to seamlessly map `mousedown`/`mouseup` and `keydown`/`keyup` events to the oscillators, ensuring that physical keyboard inputs translate perfectly to the virtual keys without rapid-fire repetition bugs.
4. **State Management:** A lightweight recording engine was developed by storing timestamps and key events in a localized array, demonstrating basic event-loop manipulation for playback.
