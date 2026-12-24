# SOI STUDIO — สตูดิโอทำบีทและเพลงพื้นหลังเว็บปลอดลิขสิทธิ์ 100%

[![Deploy to GitHub Pages](https://github.com/3963mae-design/soi-studio/actions/workflows/deploy.yml/badge.svg)](https://github.com/3963mae-design/soi-studio/actions/workflows/deploy.yml)

**Live App:** https://3963mae-design.github.io/soi-studio/

A **100% royalty-free, procedurally synthesized, Dual-Mode Beat & Background Music Studio** built with React, TypeScript, Tailwind CSS, Zustand, and the Web Audio API. Grounded in real scene research of the modern **Thai New Gen Rap / SoundCloud / Thai Swag / West Coast / 2000s R&B** ecosystem — see [`RESEARCH_NOTES.md`](./RESEARCH_NOTES.md).

---

## Features

### Dual-Mode Architecture (Live Synced, Zero Interruption)
Toggle instantaneously between **โหมดง่าย (Easy Mode)** and **โหมดโปรดิวเซอร์ (Pro Studio Mode)** without stopping playback. Every control syncs live in both directions.

#### 1. โหมดง่าย (Easy Mode — Mobile-First Plain Thai, Zero Producer Jargon)
- **7 Mood Template Cards** balanced for chill commercial web BGM through bouncy West Coast & New Gen grooves.
- **Smart Feel Sliders:** ความเร็วเพลง (`ช้าชิล` / `พอดี` / `คึกคัก`), ความหนักของกลอง / ลดความตึกๆ (`เบานุ่ม` → `กำลังดี` → `ตึ้บแน่น`), ความฟุ้ง / ความละมุน.
- **Big Thumb Instrument Pads:** กลอง, เบส, คอร์ด, ทำนอง, เสียงเสริม — tap to toggle ON/OFF and balance volume.
- **1-Tap Smart Remix (Scale-Locked):** สุ่มทำนองใหม่, สุ่มจังหวะใหม่, สุ่มคอร์ดใหม่ + live **กดรัวลูกส่ง!** turnaround fill trigger.
- **One-Tap Structure:** วนลูปเนียนๆ ใส่เว็บ vs เพลงเต็มมีท่อนฮุก.

#### 2. โหมดโปรดิวเซอร์ (Pro Studio Mode — Full DAW Workstation)
- **Multi-Track Drum Step Sequencer (16 / 32 / 64 steps):** 8 lanes (Kick, Snare, Clap, Closed Hat, Open Hat, Rimshot, Shaker, Crash/FX), per-step Velocity, Hi-hat Roll / Ratchets (`1x–4x`), Probability (`10–100%`), Swing %, Tap Tempo, and Fill Bank.
- **Interactive Piano Roll:** Scale Highlighting & Scale Lock (`Major`, `Minor`, `Pentatonic`, `Dorian`, `R&B/Soul`), Draw / Move / Resize / Delete notes, Chord Stamp Tool (`Maj7`, `Min7`, `Min9`, `Maj9`, `Min11`, `Dom7`), Velocity editing, plus playable **Touch Keyboard & X/Y Pitch-Glide Pad**.
- **Synth & Sound Design Rack:** 6 procedural engines (`FM Rhodes EP`, `Pluggnb Bell + Pad`, `G-Funk Glide Lead`, `Thai Pluck`, `Smooth Sub / 808`, `Funk Synth Bass`) + Custom `.wav`/`.mp3` drag-and-drop loader, ADSR, LP/HP Filter, Portamento/Glide, Detune/Chorus, Octave/Transpose.
- **Mixing Console & Master Bus FX:** 5 channel strips with Volume Fader, Pan, Mute/Solo, 3-Band EQ, Reverb/Delay Sends, live LED Peak Meters, Tape Warmth saturator, Mid/Side Stereo Width, Compressor + Brickwall Limiter, and real-time Waveform + FFT Spectrum Visualizer.
- **Arrangement Timeline & Persistence:** Multi-block song builder (`Intro`, `Verse`, `Hook`, `Bridge`, `Outro`) with per-block channel mutes, loop markers, Undo/Redo, `localStorage` save/load, and JSON export/import.

### 100% Royalty-Free Client-Side Audio & Export
All default drums, synths, impulse-response reverb, and delay are synthesized **procedurally in the browser** via the Web Audio API (zero copyrighted external samples). Export directly via `OfflineAudioContext`:
- **Seamless Loop (`.wav`)** — tail-wrapped for zero-click commercial web BGM loops
- **Full Song Arrangement (`.wav`)** — smooth fade-out ending
- **Individual Stems (`.wav` / `.zip`)** — Drums, Bass, Chords, Lead, FX
- **Standard MIDI File (`.mid`)** — Format 1 multi-track (GM Drums Ch.10 + melodic tracks)

---

## 7 Research-Backed Starter Presets
| Preset | BPM / Key | Vibe |
|---|---|---|
| **นุ่มละมุน 2000s R&B** *(default)* | 92 BPM · E Maj | Gentle web BGM, FM Rhodes & soft rim/clap pocket |
| **ฟุ้งฝัน ซาวด์คลาวด์** | 136 BPM · E♭ Maj | Dreamy Pluggnb half-time bell/pad shimmer |
| **ดึกสงัด นุ่มลึก** | 88 BPM · A♭ Maj | Ultra-chill nocturnal velvet groove |
| **พิณโมเดิร์น ชิลๆ** | 96 BPM · D Min Pentatonic | Modern Thai Khim/Phin-inspired pluck chill |
| **สดใส โยกเพลิน** | 116 BPM · D Maj | Upbeat SoundCloud Pop / Disco-R&B crossover |
| **โยกเด้ง เวสต์โคสต์** | 96 BPM · D Min | West Coast / G-Funk glide lead & rubbery funk bass |
| **นิวเจน เด้งจัด** | 170 BPM · E Min | Fast half-time Thai New Gen Jerk bounce |

---

## Local Development

```bash
npm install
npm run dev
npm test
npm run build
```

## License
MIT License — generated audio is 100% procedurally synthesized and free for commercial use.
