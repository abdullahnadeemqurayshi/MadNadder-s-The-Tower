// Patch 0.04e: Epic 16-bit Symphonic Stereo Synthesizer (SPC700 / Orchestral Dark Fantasy)
// Features cathedral dual-tap stereo reverb, dynamics limiter, brass chords, choir swells,
// triple-layered heroic leads, thundering timpani, crash cymbals, ping-pong harp arpeggios,
// spatial stereo SFX, and distinct warning/deny alerts.

import type { NpcVoiceId, Settings } from './types';

export type MusicMood =
  | 'menu'
  | 'floor_crypt'
  | 'floor_cavern'
  | 'floor_gilded'
  | 'miniboss'
  | 'boss'
  | 'sanctuary';

interface TrackData {
  bpm: number;
  lead: number[];
  arp: number[];
  bass: number[];
  chords: { step: number; notes: number[] }[];
  timpani: number[]; // pitch freq (0 = none)
  drums: number[]; // 0=none, 1=kick, 2=snare, 3=hat, 4=kick+hat, 5=crash+kick
  leadWave: OscillatorType;
  grandeur: number; // 0.6..1.15 brass/choir scale
}

const NOTE: Record<string, number> = {
  _: 0,
  E1: 41.2, F1: 43.65, G1: 49.0, Gs1: 51.91, A1: 55.0, Bb1: 58.27, B1: 61.74,
  C2: 65.41, Cs2: 69.3, D2: 73.42, Ds2: 77.78, Eb2: 77.78, E2: 82.41, F2: 87.31, Fs2: 92.5, G2: 98.0, Gs2: 103.83, A2: 110.0, Bb2: 116.54, B2: 123.47,
  C3: 130.81, Cs3: 138.59, D3: 146.83, Ds3: 155.56, Eb3: 155.56, E3: 164.81, F3: 174.61, Fs3: 185.0, G3: 196.0, Gs3: 207.65, A3: 220.0, Bb3: 233.08, B3: 246.94,
  C4: 261.63, Cs4: 277.18, D4: 293.66, Ds4: 311.13, Eb4: 311.13, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.0, Gs4: 415.3, A4: 440.0, Bb4: 466.16, B4: 493.88,
  C5: 523.25, Cs5: 554.37, D5: 587.33, Ds5: 622.25, Eb5: 622.25, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, Gs5: 830.61, A5: 880.0, Bb5: 932.33,
};
const n = (...keys: (string | number)[]) =>
  keys.map((k) => (typeof k === 'string' ? (NOTE[k] ?? 0) : k));
const ch = (step: number, ...keys: string[]) => ({ step, notes: n(...keys) });

const TRACKS: Record<MusicMood, TrackData> = {
  // Noble heroic D-minor cathedral overture rising to soaring brass grandeur
  menu: {
    bpm: 104,
    leadWave: 'sawtooth',
    grandeur: 1.08,
    lead: n(
      'D4','_','F4','A4','D5','_','C5','A4', 'Bb4','_','A4','G4','A4','_','_','_',
      'F4','_','A4','C5','Bb4','_','G4','E4', 'F4','_','E4','Cs4','D4','_','_','_',
      'A4','_','C5','D5','E5','_','D5','C5', 'F5','_','E5','D5','C5','_','A4','_',
      'Bb4','_','D5','F5','E5','_','C5','A4', 'D5','_','_','_','Cs5','_','A4','_'
    ),
    arp: n(
      'D3','A3','F3','A3','D3','A3','F3','A3', 'Bb2','F3','D3','F3','A2','E3','Cs3','E3',
      'F3','C4','A3','C4','G2','D3','Bb2','D3', 'A2','E3','Cs3','E3','D3','A3','F3','A3',
      'D3','A3','F3','A3','C3','G3','E3','G3', 'F3','C4','A3','C4','A2','E3','C3','E3',
      'Bb2','F3','D3','F3','C3','G3','E3','G3', 'D3','A3','F3','A3','A2','E3','Cs3','E3'
    ),
    bass: n(
      'D2','_','_','D2','D2','_','A2','_', 'Bb1','_','_','Bb1','A1','_','E2','_',
      'F2','_','_','C2','G2','_','D2','_', 'A1','_','E2','_','D2','_','_','_',
      'D2','_','D2','_','C2','_','C2','_', 'F2','_','F2','_','A1','_','A1','_',
      'Bb1','_','Bb1','_','C2','_','C2','_', 'D2','_','D2','_','A1','_','_','_'
    ),
    chords: [
      ch(0, 'D3','F3','A3','D4'), ch(8, 'Bb2','D3','F3','Bb3'), ch(12, 'A2','Cs3','E3','A3'),
      ch(16, 'F3','A3','C4'), ch(20, 'G2','Bb2','D3','G3'), ch(24, 'A2','Cs3','E3','A3'), ch(28, 'D3','F3','A3','D4'),
      ch(32, 'D3','F3','A3','D4'), ch(36, 'C3','E3','G3','C4'), ch(40, 'F3','A3','C4','F4'), ch(44, 'A2','C3','E3','A3'),
      ch(48, 'Bb2','D3','F3','Bb3'), ch(52, 'C3','E3','G3','C4'), ch(56, 'D3','F3','A3','D4'), ch(60, 'A2','Cs3','E3','A3'),
    ],
    timpani: n(
      'D2',0,0,0,0,0,'A1',0, 'Bb1',0,0,0,'A1',0,0,0,
      'F2',0,0,0,'G1',0,0,0, 'A1',0,0,'E2','D2',0,0,0,
      'D2',0,0,0,'C2',0,0,0, 'F2',0,0,0,'A1',0,0,0,
      'Bb1',0,0,0,'C2',0,0,0, 'D2',0,'D2',0,'A1','A1','A1',0
    ),
    drums: [
      5,0,3,0, 1,0,3,0, 1,0,3,0, 2,0,3,3,
      5,0,3,0, 1,0,3,0, 2,0,3,2, 1,0,3,0,
      5,0,3,0, 1,0,3,2, 5,0,3,0, 1,0,2,3,
      1,0,3,0, 2,0,3,2, 5,0,2,0, 1,2,2,3,
    ],
  },

  // Dark Gothic Catacomb March (E minor -> dramatic diminished ascent)
  floor_crypt: {
    bpm: 118,
    leadWave: 'sawtooth',
    grandeur: 0.94,
    lead: n(
      'E4','_','G4','_','B4','_','A4','G4', 'Fs4','_','E4','_','Ds4','_','B3','_',
      'C4','_','E4','_','G4','_','Fs4','E4', 'D4','_','B3','_','B3','_','_','_',
      'E4','_','B4','_','C5','_','B4','A4', 'G4','_','Fs4','E4','Fs4','_','B4','_',
      'A4','_','G4','F4','E4','_','D4','B3', 'C4','_','Ds4','_','E4','_','_','_'
    ),
    arp: n(
      'E3','G3','B3','E4','E3','G3','B3','E4', 'B2','Ds3','Fs3','B3','B2','Ds3','Fs3','B3',
      'C3','E3','G3','C4','A2','C3','E3','A3', 'D3','Fs3','A3','D4','B2','Ds3','Fs3','B3',
      'E3','G3','B3','E4','A2','C3','E3','A3', 'E3','G3','B3','E4','B2','Ds3','Fs3','B3',
      'F2','A2','C3','F3','E3','G3','B3','E4', 'C3','E3','G3','C4','B2','Ds3','Fs3','B3'
    ),
    bass: n(
      'E2','_','E2','_','E2','_','G2','_', 'B1','_','B1','_','B1','_','Ds2','_',
      'C2','_','C2','_','A1','_','A1','_', 'D2','_','D2','_','B1','_','_','_',
      'E2','E2','_','E2','A1','A1','_','A1', 'E2','_','G2','_','B1','_','Fs2','_',
      'F2','_','F2','_','E2','_','D2','_', 'C2','_','B1','_','E2','_','_','_'
    ),
    chords: [
      ch(0, 'E3','G3','B3'), ch(8, 'B2','Ds3','Fs3'), ch(16, 'C3','E3','G3'), ch(24, 'B2','Ds3','Fs3','A3'),
      ch(32, 'E3','G3','B3','E4'), ch(36, 'A2','C3','E3','A3'), ch(40, 'E3','G3','B3'), ch(44, 'B2','Ds3','Fs3'),
      ch(48, 'F2','A2','C3'), ch(52, 'E3','G3','B3'), ch(56, 'C3','E3','G3'), ch(60, 'B2','Ds3','Fs3','B3'),
    ],
    timpani: n(
      'E2',0,0,0,0,0,0,0, 'B1',0,0,0,0,0,'B1',0,
      'C2',0,0,0,'A1',0,0,0, 'D2',0,0,0,'B1',0,'B1',0,
      'E2',0,0,'E2','A1',0,0,0, 'E2',0,0,0,'B1',0,'B1',0,
      'F2',0,0,0,'E2',0,0,0, 'C2',0,'B1',0,'E2',0,'E2',0
    ),
    drums: [
      5,3,2,3, 4,3,2,3, 4,3,2,3, 4,0,2,2,
      5,3,2,3, 4,3,2,3, 4,3,2,3, 1,2,2,3,
      5,3,2,3, 4,4,2,3, 4,3,2,3, 4,0,2,2,
      4,3,2,3, 4,3,2,3, 1,2,2,2, 5,0,2,3,
    ],
  },

  // Brooding deep orchestral subterranean descent
  floor_cavern: {
    bpm: 102,
    leadWave: 'triangle',
    grandeur: 0.9,
    lead: n(
      'D4','_','_','F4','E4','_','D4','_', 'Bb3','_','_','D4','C4','_','A3','_',
      'G3','_','Bb3','D4','F4','_','E4','D4', 'A3','_','_','_','Cs4','_','_','_',
      'F4','_','G4','A4','Bb4','_','A4','G4', 'A4','_','F4','D4','E4','_','_','_',
      'G4','_','F4','E4','D4','_','C4','Bb3', 'A3','_','Cs4','E4','D4','_','_','_'
    ),
    arp: n(
      'D3','F3','A3','D4','D3','F3','A3','D4', 'Bb2','D3','F3','Bb3','C3','E3','G3','C4',
      'G2','Bb2','D3','G3','F2','A2','C3','F3', 'A2','E3','A3','Cs4','A2','Cs3','E3','A3',
      'F3','A3','C4','F4','G2','Bb2','D3','G3', 'D3','F3','A3','D4','A2','Cs3','E3','A3',
      'G2','Bb2','D3','G3','Bb2','D3','F3','Bb3', 'A2','Cs3','E3','A3','D3','F3','A3','D4'
    ),
    bass: n(
      'D2','_','_','D2','D2','_','A2','_', 'Bb1','_','_','Bb1','C2','_','G2','_',
      'G1','_','_','G1','F2','_','_','F2', 'A1','_','E2','_','A1','_','_','_',
      'F2','_','_','F2','G1','_','_','G1', 'D2','_','A1','_','A1','_','_','_',
      'G1','_','_','G1','Bb1','_','_','Bb1', 'A1','_','E2','_','D2','_','_','_'
    ),
    chords: [
      ch(0, 'D3','F3','A3'), ch(8, 'Bb2','D3','F3'), ch(16, 'G2','Bb2','D3'), ch(24, 'A2','Cs3','E3','A3'),
      ch(32, 'F3','A3','C4'), ch(40, 'D3','F3','A3'), ch(48, 'G2','Bb2','D3'), ch(56, 'A2','Cs3','E3','D4'),
    ],
    timpani: n(
      'D2',0,0,0,0,0,0,0, 'Bb1',0,0,0,'C2',0,0,0,
      'G1',0,0,0,'F2',0,0,0, 'A1',0,0,0,'A1',0,0,0,
      'F2',0,0,0,'G1',0,0,0, 'D2',0,0,0,'A1',0,'A1',0,
      'G1',0,0,0,'Bb1',0,0,0, 'A1',0,'A1',0,'D2',0,0,0
    ),
    drums: [
      5,0,3,0, 0,0,2,0, 1,0,3,0, 0,0,3,3,
      1,0,3,0, 0,0,2,0, 1,0,2,0, 3,0,2,3,
      5,0,3,0, 1,0,2,0, 1,0,3,0, 2,0,3,3,
      1,0,3,0, 1,0,2,0, 2,0,2,2, 5,0,0,0,
    ],
  },

  // Regal Upper Spire (Floor 6+): Ascending golden brass & dramatic choral tension
  floor_gilded: {
    bpm: 128,
    leadWave: 'sawtooth',
    grandeur: 1.12,
    lead: n(
      'A4','_','B4','C5','E5','_','D5','C5', 'B4','_','G4','_','A4','_','_','_',
      'F4','_','A4','C5','B4','_','G4','E4', 'F4','_','E4','D4','E4','_','_','_',
      'C5','_','D5','E5','F5','_','E5','D5', 'E5','_','C5','A4','B4','_','Gs4','_',
      'A4','_','C5','E5','G5','_','F5','E5', 'E5','_','Gs4','B4','A4','_','_','_'
    ),
    arp: n(
      'A3','C4','E4','A4','A3','C4','E4','A4', 'G3','B3','D4','G4','A3','C4','E4','A4',
      'F3','A3','C4','F4','G3','B3','D4','G4', 'F3','A3','C4','F4','E3','Gs3','B3','E4',
      'C3','E3','G3','C4','D3','F3','A3','D4', 'A3','C4','E4','A4','E3','Gs3','B3','E4',
      'A3','C4','E4','A4','C4','E4','G4','C5', 'E3','Gs3','B3','E4','A3','C4','E4','A4'
    ),
    bass: n(
      'A2','_','E2','_','A2','_','C3','_', 'G2','_','D2','_','A2','_','E2','_',
      'F2','_','C2','_','G2','_','D2','_', 'F2','_','F2','_','E2','_','B2','_',
      'C2','_','G2','_','D2','_','A2','_', 'A2','_','E2','_','E2','_','Gs2','_',
      'A2','_','C3','_','C3','_','G2','_', 'E2','_','B2','_','A2','_','_','_'
    ),
    chords: [
      ch(0, 'A3','C4','E4'), ch(8, 'G3','B3','D4'), ch(16, 'F3','A3','C4'), ch(24, 'E3','Gs3','B3','E4'),
      ch(32, 'C3','E3','G3','C4'), ch(36, 'D3','F3','A3','D4'), ch(40, 'A3','C4','E4'), ch(44, 'E3','Gs3','B3'),
      ch(48, 'A3','C4','E4','A4'), ch(52, 'C3','E3','G3','C4'), ch(56, 'E3','Gs3','B3','E4'), ch(60, 'A3','C4','E4','A4'),
    ],
    timpani: n(
      'A1',0,0,'E2','A1',0,0,0, 'G1',0,0,0,'A1',0,0,0,
      'F2',0,0,0,'G1',0,0,0, 'F2',0,'F2',0,'E2',0,0,0,
      'C2',0,0,0,'D2',0,0,0, 'A1',0,0,0,'E2',0,'E2',0,
      'A1',0,'A1',0,'C2',0,0,0, 'E2',0,'E2',0,'A1',0,'A1',0
    ),
    drums: [
      5,0,3,3, 2,0,3,0, 4,0,3,3, 2,0,4,0,
      5,0,3,3, 2,0,3,0, 4,3,2,3, 1,2,2,2,
      5,0,3,3, 2,0,3,2, 4,0,3,3, 2,0,4,2,
      5,3,2,3, 4,3,2,3, 2,2,2,2, 5,0,2,3,
    ],
  },

  // Iron Warden Mini-Boss: Driving war-horn ostinato & relentless snare/timpani battery
  miniboss: {
    bpm: 146,
    leadWave: 'sawtooth',
    grandeur: 1.15,
    lead: n(
      'D4','D4','F4','D4','G4','F4','E4','D4', 'C4','C4','E4','C4','F4','E4','D4','C4',
      'Bb3','Bb3','D4','F4','G4','F4','E4','D4', 'A3','A3','Cs4','E4','A4','_','G4','E4',
      'D5','_','C5','Bb4','A4','_','F4','D4', 'G4','_','Bb4','D5','C5','_','A4','_',
      'Bb4','A4','G4','F4','E4','D4','E4','F4', 'A4','_','Cs5','_','D5','_','_','_'
    ),
    arp: n(
      'D3','A3','F3','A3','D3','A3','F3','A3', 'C3','G3','E3','G3','C3','G3','E3','G3',
      'Bb2','F3','D3','F3','G2','D3','Bb2','D3', 'A2','E3','Cs3','E3','A2','E3','A3','E3',
      'D3','A3','F3','A3','D3','A3','F3','A3', 'G2','D3','Bb2','D3','C3','G3','E3','G3',
      'Bb2','F3','D3','F3','G2','D3','Bb2','D3', 'A2','E3','Cs3','E3','D3','A3','D4','A3'
    ),
    bass: n(
      'D2','D2','D2','_','D2','D2','G2','F2', 'C2','C2','C2','_','C2','C2','F2','E2',
      'Bb1','Bb1','Bb1','_','G1','G1','G1','_', 'A1','A1','A1','_','A1','E2','A1','_',
      'D2','D2','F2','D2','D2','D2','C2','Bb1', 'G1','G1','Bb1','G1','C2','C2','E2','C2',
      'Bb1','Bb1','D2','Bb1','G1','G1','Bb1','G1', 'A1','A1','Cs2','E2','D2','D2','D2','_'
    ),
    chords: [
      ch(0, 'D3','F3','A3'), ch(8, 'C3','E3','G3'), ch(16, 'Bb2','D3','F3'), ch(24, 'A2','Cs3','E3','A3'),
      ch(32, 'D3','F3','A3','D4'), ch(40, 'G2','Bb2','D3','G3'), ch(48, 'Bb2','D3','F3','Bb3'), ch(56, 'A2','Cs3','E3','A3'),
    ],
    timpani: n(
      'D2',0,'D2',0,'D2',0,'G1',0, 'C2',0,'C2',0,'C2',0,'F2',0,
      'Bb1',0,'Bb1',0,'G1',0,'G1',0, 'A1',0,'A1',0,'A1','A1','A1',0,
      'D2',0,'D2',0,'D2',0,'D2',0, 'G1',0,'G1',0,'C2',0,'C2',0,
      'Bb1',0,'Bb1',0,'G1',0,'G1',0, 'A1','A1','A1','A1','D2',0,'D2',0
    ),
    drums: [
      5,3,2,3, 4,4,2,3, 4,3,2,3, 4,4,2,2,
      5,3,2,3, 4,4,2,3, 4,3,2,3, 2,2,4,2,
      5,3,2,3, 4,4,2,3, 4,3,2,3, 4,4,2,2,
      5,3,2,3, 4,4,2,3, 2,2,2,2, 5,2,5,2,
    ],
  },

  // Obsidian Archon Final Boss: Apocalyptic Choir, Organ, & Relentless Double-Time Climax!
  boss: {
    bpm: 162,
    leadWave: 'sawtooth',
    grandeur: 1.2,
    lead: n(
      'E4','E4','G4','E4','Bb4','A4','G4','F4', 'E4','_','B4','_','A4','G4','F4','E4',
      'D4','D4','F4','D4','A4','G4','F4','E4', 'C4','B3','C4','D4','E4','_','_','_',
      'E5','_','Ds5','B4','C5','_','B4','A4', 'Bb4','_','A4','G4','Fs4','_','B4','_',
      'G4','A4','B4','C5','D5','C5','B4','A4', 'B4','_','Ds5','_','E5','_','_','_'
    ),
    arp: n(
      'E3','B3','G3','B3','E3','Bb3','G3','Bb3', 'E3','B3','G3','B3','E3','B3','G3','B3',
      'D3','A3','F3','A3','D3','A3','F3','A3', 'C3','G3','E3','G3','E3','B3','E4','B3',
      'E3','B3','G3','B3','C3','G3','E3','G3', 'Bb2','F3','D3','F3','B2','Ds3','Fs3','B3',
      'E3','G3','B3','E4','A2','C3','E3','A3', 'B2','Ds3','Fs3','B3','E3','B3','E4','B3'
    ),
    bass: n(
      'E2','E2','E2','E2','Bb1','A1','G1','F1', 'E2','E2','E2','E2','G2','_','F2','_',
      'D2','D2','D2','D2','A1','G1','F1','E1', 'C2','C2','D2','D2','E2','E2','E2','_',
      'E2','E2','E2','E2','C2','C2','C2','C2', 'Bb1','Bb1','Bb1','Bb1','B1','B1','B1','B1',
      'E2','E2','G2','E2','A1','A1','C2','A1', 'B1','B1','Ds2','Fs2','E2','E2','E2','_'
    ),
    chords: [
      ch(0, 'E3','G3','B3','E4'), ch(4, 'E3','G3','Bb3','E4'), ch(8, 'E3','G3','B3'),
      ch(16, 'D3','F3','A3','D4'), ch(24, 'C3','E3','G3'), ch(28, 'E3','G3','B3'),
      ch(32, 'E3','G3','B3','E4'), ch(36, 'C3','E3','G3','C4'), ch(40, 'Bb2','D3','F3'), ch(44, 'B2','Ds3','Fs3','B3'),
      ch(48, 'E3','G3','B3','E4'), ch(52, 'A2','C3','E3','A3'), ch(56, 'B2','Ds3','Fs3','B3'), ch(60, 'E3','G3','B3','E4'),
    ],
    timpani: n(
      'E2',0,'E2',0,'Bb1',0,'G1',0, 'E2',0,'E2',0,'B1','B1','B1',0,
      'D2',0,'D2',0,'A1',0,'F2',0, 'C2',0,'D2',0,'E2',0,'E2',0,
      'E2','E2',0,'E2','C2',0,'C2',0, 'Bb1',0,'Bb1',0,'B1','B1','B1',0,
      'E2',0,'E2',0,'A1',0,'A1',0, 'B1','B1','B1','B1','E2',0,'E2',0
    ),
    drums: [
      5,3,2,3, 4,1,2,3, 4,3,2,3, 4,2,4,2,
      5,3,2,3, 4,1,2,3, 4,3,2,3, 2,2,2,4,
      5,3,2,3, 4,1,2,3, 4,3,2,3, 4,2,4,2,
      5,3,2,3, 4,1,2,3, 2,2,2,2, 5,2,5,2,
    ],
  },

  // Warm sacred respite sanctuary with soaring harp & soft choir
  sanctuary: {
    bpm: 92,
    leadWave: 'triangle',
    grandeur: 0.85,
    lead: n(
      'F4','_','A4','_','C5','_','A4','_', 'G4','_','Bb4','_','D5','_','C5','_',
      'A4','_','F4','_','G4','_','E4','_', 'F4','_','_','_','_','_','_','_',
      'C5','_','D5','_','F5','_','E5','D5', 'C5','_','Bb4','_','A4','_','G4','_',
      'A4','_','F4','_','G4','_','C5','_', 'F4','_','_','_','_','_','_','_'
    ),
    arp: n(
      'F3','A3','C4','F4','F3','A3','C4','F4', 'G3','Bb3','D4','G4','C3','E3','G3','C4',
      'F3','A3','C4','F4','C3','E3','G3','C4', 'F3','A3','C4','F4','F3','C4','A3','F3',
      'F3','A3','C4','F4','D3','F3','A3','D4', 'Bb2','D3','F3','Bb3','C3','E3','G3','C4',
      'D3','F3','A3','D4','G3','Bb3','D4','G4', 'F3','A3','C4','F4','F3','C4','A3','F3'
    ),
    bass: n(
      'F2','_','_','C3','F2','_','_','C3', 'G2','_','_','D3','C2','_','_','G2',
      'F2','_','_','C3','C2','_','_','G2', 'F2','_','_','C3','F2','_','_','_',
      'F2','_','_','C3','D2','_','_','A2', 'Bb1','_','_','F2','C2','_','_','G2',
      'D2','_','_','A2','G2','_','_','C3', 'F2','_','_','C3','F2','_','_','_'
    ),
    chords: [
      ch(0, 'F3','A3','C4'), ch(8, 'G3','Bb3','D4'), ch(16, 'F3','A3','C4'), ch(24, 'F3','A3','C4'),
      ch(32, 'F3','A3','C4','F4'), ch(40, 'Bb2','D3','F3','Bb3'), ch(48, 'D3','F3','A3'), ch(56, 'F3','A3','C4','F4'),
    ],
    timpani: n(
      'F2',0,0,0,0,0,0,0, 'G1',0,0,0,'C2',0,0,0,
      'F2',0,0,0,'C2',0,0,0, 'F2',0,0,0,0,0,0,0,
      'F2',0,0,0,'D2',0,0,0, 'Bb1',0,0,0,'C2',0,0,0,
      'D2',0,0,0,'G1',0,0,0, 'F2',0,0,0,0,0,0,0
    ),
    drums: [
      1,0,0,0, 3,0,0,0, 1,0,0,0, 3,0,0,0,
      1,0,0,0, 3,0,0,0, 1,0,0,0, 3,0,0,0,
      5,0,0,0, 3,0,0,0, 1,0,0,0, 3,0,0,0,
      1,0,0,0, 3,0,0,0, 5,0,0,0, 0,0,0,0,
    ],
  },
};

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicDry: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicEchoSend: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private step = 0;
  private mood: MusicMood = 'menu';
  private settings: Pick<Settings, 'masterVol' | 'musicVol' | 'sfxVol' | 'spatialAudio' | 'muted'> = {
    masterVol: 0.8,
    musicVol: 0.6,
    sfxVol: 0.85,
    spatialAudio: true,
    muted: false,
  };
  private unlocked = false;
  public onSubtitle?: (text: string, color?: string) => void;

  unlock(): void {
    if (this.unlocked && this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().then(() => this.flushSequencerIfIdle()).catch(() => {});
      }
      return;
    }
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.musicDry = this.ctx.createGain();
      this.musicDry.gain.value = 1;
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      // Master dynamics compressor keeps brass, timpani, choir & organ huge without clipping
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 18;
      comp.ratio.value = 4.5;
      comp.attack.value = 0.008;
      comp.release.value = 0.16;

      // Dual-tap Cathedral Hall stereo echo/reverb bus for dramatic orchestral grandeur
      const delayL = this.ctx.createDelay(0.6);
      const delayR = this.ctx.createDelay(0.6);
      delayL.delayTime.value = 0.27;
      delayR.delayTime.value = 0.41;

      const filterL = this.ctx.createBiquadFilter();
      const filterR = this.ctx.createBiquadFilter();
      filterL.type = 'lowpass';
      filterR.type = 'lowpass';
      filterL.frequency.value = 2100;
      filterR.frequency.value = 1650;

      const fbL = this.ctx.createGain();
      const fbR = this.ctx.createGain();
      fbL.gain.value = 0.36;
      fbR.gain.value = 0.34;

      const wetL = this.ctx.createGain();
      const wetR = this.ctx.createGain();
      wetL.gain.value = 0.3;
      wetR.gain.value = 0.28;

      this.musicEchoSend = this.ctx.createGain();
      this.musicEchoSend.gain.value = 0.48;

      this.musicEchoSend.connect(delayL);
      this.musicEchoSend.connect(delayR);
      delayL.connect(filterL);
      delayR.connect(filterR);
      filterL.connect(fbL);
      filterR.connect(fbR);
      fbL.connect(delayR);
      fbR.connect(delayL);

      if (typeof this.ctx.createStereoPanner === 'function') {
        const panL = this.ctx.createStereoPanner();
        const panR = this.ctx.createStereoPanner();
        panL.pan.value = -0.65;
        panR.pan.value = 0.65;
        filterL.connect(wetL);
        filterR.connect(wetR);
        wetL.connect(panL);
        wetR.connect(panR);
        panL.connect(comp);
        panR.connect(comp);
      } else {
        filterL.connect(wetL);
        filterR.connect(wetR);
        wetL.connect(comp);
        wetR.connect(comp);
      }

      // Route BOTH dry music and cathedral reverb through comp -> musicGain -> masterGain
      // so Music Volume scales/mutes the entire music mix including reverb tails
      this.musicDry.connect(comp);
      comp.connect(this.musicGain);
      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.unlocked = true;
      this.applyVolumes(true);
      this.ctx.addEventListener?.('statechange', () => {
        if (this.ctx?.state === 'running') {
          this.flushSequencerIfIdle();
        }
      });
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().then(() => this.flushSequencerIfIdle()).catch(() => {});
      }
      this.startSequencer(true);
    } catch {
      // Ignore audio errors on restricted devices
    }
  }

  updateSettings(s: Pick<Settings, 'masterVol' | 'musicVol' | 'sfxVol' | 'spatialAudio' | 'muted'>): void {
    this.settings = { ...s };
    this.applyVolumes();
  }

  setMood(mood: MusicMood): void {
    if (this.mood === mood) return;
    this.mood = mood;
    this.step = 0;
  }

  setFloorMood(floor: number, isShopFloor: boolean): void {
    if (floor === 10) this.setMood('boss');
    else if (floor === 5) this.setMood('miniboss');
    else if (isShopFloor) this.setMood('sanctuary');
    else if (floor === 2 || floor === 7 || floor === 8) this.setMood('floor_cavern');
    else if (floor === 6 || floor === 9) this.setMood('floor_gilded');
    else this.setMood('floor_crypt');
  }

  private taperVolume(v: number): number {
    const clamped = Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
    return clamped <= 0.001 ? 0 : Math.pow(clamped, 1.6);
  }

  private applyVolumes(immediate = false): void {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const master = this.settings.muted ? 0 : this.taperVolume(this.settings.masterVol);
    const music = this.settings.muted ? 0 : this.taperVolume(this.settings.musicVol) * 0.65;
    const sfx = this.settings.muted ? 0 : this.taperVolume(this.settings.sfxVol) * 0.95;

    const setSmooth = (param: AudioParam, target: number) => {
      param.cancelScheduledValues(now);
      if (immediate) {
        param.setValueAtTime(target, now);
      } else {
        param.setTargetAtTime(target, now, target === 0 ? 0.015 : 0.03);
      }
    };

    setSmooth(this.masterGain.gain, master);
    setSmooth(this.musicGain.gain, music);
    setSmooth(this.sfxGain.gain, sfx);
  }

  private flushSequencerIfIdle(): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    if (this.step === 0) {
      if (this.musicTimer !== null) {
        clearTimeout(this.musicTimer);
        this.musicTimer = null;
      }
      this.startSequencer(true);
    }
  }

  private startSequencer(immediate = false): void {
    if (this.musicTimer !== null) return;
    const tick = () => {
      const tr = TRACKS[this.mood];
      const stepMs = (60 / tr.bpm / 2) * 1000;
      const stepSec = stepMs / 1000;
      if (this.ctx && this.musicDry && this.ctx.state === 'running') {
        const musicAudible =
          !this.settings.muted && this.settings.masterVol > 0.001 && this.settings.musicVol > 0.001;
        if (musicAudible) {
          const now = this.ctx.currentTime;
          const i = this.step % tr.lead.length;
          const gr = tr.grandeur;

          // 1. Triple-layered heroic horn / choir-lead ensemble with warm stereo width
          const lf = tr.lead[i];
          if (lf > 0) {
            const leadAmp = (tr.leadWave === 'sawtooth' ? 0.072 : 0.1) * gr;
            this.playMusicTone(lf, tr.leadWave, leadAmp, stepSec * 1.95, 2400, now, -0.22, true, 0.018);
            this.playMusicTone(lf * 1.0048, 'triangle', leadAmp * 0.72, stepSec * 1.9, 2000, now, 0.22, true, 0.02);
            // Rich octave-below orchestral cello/horn doubling on dramatic motifs
            if (i >= 32 || this.mood === 'boss' || this.mood === 'miniboss' || this.mood === 'menu') {
              this.playMusicTone(lf * 0.5, 'sawtooth', leadAmp * 0.42, stepSec * 1.85, 920, now, 0, true, 0.028);
            }
          }

          // 2. Shimmering stereo ping-pong harp / harpsichord ostinato
          const af = tr.arp[i];
          if (af > 0) {
            const pan = (i % 2 === 0 ? -1 : 1) * 0.48;
            this.playMusicTone(af, 'triangle', 0.062 * gr, stepSec * 1.45, 2200, now, pan, true, 0.006);
          }

          // 3. Deep Pipe Organ / Sub Bass foundation
          const bf = tr.bass[i];
          if (bf > 0) {
            this.playMusicTone(bf, 'sine', 0.2 * gr, stepSec * 2.1, 280, now, 0, false, 0.01);
            this.playMusicTone(bf, 'sawtooth', 0.06 * gr, stepSec * 1.65, 480, now, 0, true, 0.018);
          }

          // 4. Sweeping Cathedral Brass & Choir "Aah" Chord Voicings
          const chordHit = tr.chords.find((c) => c.step === i);
          if (chordHit) {
            const chordDur = stepSec * 7.8;
            this.playBrassChord(chordHit.notes, chordDur, 0.032 * gr, now);
            this.playChoirPad(chordHit.notes[0] * 2, chordDur, 0.034 * gr, now);
          }

          // 5. Thundering Orchestral Timpani kettle drum
          const tp = tr.timpani[i];
          if (tp > 0) {
            this.playTimpani(tp, now, 0.22 * gr);
          }

          // 6. Symphonic Percussion + Crash Cymbals on grand climaxes
          const d = tr.drums[i];
          if (d === 1 || d === 4 || d === 5) this.playDrumKick(now);
          if (d === 2) this.playDrumSnare(now);
          if (d === 3 || d === 4) this.playDrumHat(now);
          if (d === 5) this.playCymbal(now, 0.08 * gr);
        }
        this.step++;
      }

      this.musicTimer = window.setTimeout(tick, stepMs);
    };
    this.musicTimer = window.setTimeout(tick, immediate ? 0 : 120);
  }

  private playMusicTone(
    freq: number,
    type: OscillatorType,
    amp: number,
    dur: number,
    filterHz: number,
    now: number,
    pan = 0,
    sendEcho = false,
    attack = 0.014
  ): void {
    if (!this.ctx || !this.musicDry) return;
    const osc = this.ctx.createOscillator();
    const flt = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(filterHz * 1.35, now);
    flt.frequency.exponentialRampToValueAtTime(Math.max(220, filterHz * 0.52), now + dur);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(amp, now + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(flt);
    flt.connect(g);
    if (typeof this.ctx.createStereoPanner === 'function' && pan !== 0) {
      const p = this.ctx.createStereoPanner();
      p.pan.value = pan;
      g.connect(p);
      p.connect(this.musicDry);
      if (sendEcho && this.musicEchoSend) p.connect(this.musicEchoSend);
    } else {
      g.connect(this.musicDry);
      if (sendEcho && this.musicEchoSend) g.connect(this.musicEchoSend);
    }
    osc.start(now);
    osc.stop(now + dur + 0.04);
  }

  private playBrassChord(notes: number[], dur: number, amp: number, now: number): void {
    if (!this.ctx || !this.musicDry) return;
    notes.forEach((f, idx) => {
      if (f <= 0) return;
      const pan = notes.length === 1 ? 0 : -0.52 + (idx / (notes.length - 1)) * 1.04;
      const osc = this.ctx!.createOscillator();
      const flt = this.ctx!.createBiquadFilter();
      const g = this.ctx!.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(420, now);
      flt.frequency.exponentialRampToValueAtTime(1450, now + Math.min(0.32, dur * 0.25));
      flt.frequency.exponentialRampToValueAtTime(520, now + dur);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(amp, now + Math.min(0.22, dur * 0.2));
      g.gain.linearRampToValueAtTime(amp * 0.68, now + dur * 0.7);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(flt);
      flt.connect(g);
      if (typeof this.ctx!.createStereoPanner === 'function') {
        const p = this.ctx!.createStereoPanner();
        p.pan.value = pan;
        g.connect(p);
        p.connect(this.musicDry!);
        if (this.musicEchoSend) p.connect(this.musicEchoSend);
      } else {
        g.connect(this.musicDry!);
        if (this.musicEchoSend) g.connect(this.musicEchoSend);
      }
      osc.start(now);
      osc.stop(now + dur + 0.05);
    });
  }

  private playChoirPad(freq: number, dur: number, amp: number, now: number): void {
    if (!this.ctx || !this.musicDry || freq <= 0) return;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const formant = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc2.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * 1.0035, now);
    formant.type = 'bandpass';
    formant.frequency.value = 780;
    formant.Q.value = 1.6;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(amp, now + Math.min(0.4, dur * 0.32));
    g.gain.linearRampToValueAtTime(amp * 0.75, now + dur * 0.75);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(formant);
    osc2.connect(formant);
    formant.connect(g);
    g.connect(this.musicDry);
    if (this.musicEchoSend) g.connect(this.musicEchoSend);
    osc.start(now);
    osc2.start(now);
    osc.stop(now + dur + 0.05);
    osc2.stop(now + dur + 0.05);
  }

  private playTimpani(freq: number, now: number, amp: number): void {
    if (!this.ctx || !this.musicDry) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq * 1.48, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(42, freq), now + 0.09);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(amp, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.56);
    osc.connect(g);
    g.connect(this.musicDry);
    if (this.musicEchoSend) g.connect(this.musicEchoSend);
    osc.start(now);
    osc.stop(now + 0.6);
  }

  private playCymbal(now: number, amp: number): void {
    if (!this.ctx || !this.musicDry) return;
    const dur = 0.62;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'highpass';
    flt.frequency.value = 3400;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(amp, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(this.musicDry);
    if (this.musicEchoSend) g.connect(this.musicEchoSend);
    src.start(now);
  }

  private playDrumKick(now: number): void {
    if (!this.ctx || !this.musicDry) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.14);
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(g);
    g.connect(this.musicDry);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  private playDrumSnare(now: number): void {
    if (!this.ctx || !this.musicDry) return;
    const len = Math.floor(this.ctx.sampleRate * 0.08);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'highpass';
    flt.frequency.value = 1150;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
    src.connect(flt);
    flt.connect(g);
    g.connect(this.musicDry);
    src.start(now);
  }

  private playDrumHat(now: number): void {
    if (!this.ctx || !this.musicDry) return;
    const len = Math.floor(this.ctx.sampleRate * 0.025);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'highpass';
    flt.frequency.value = 5000;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.04, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.025);
    src.connect(flt);
    flt.connect(g);
    g.connect(this.musicDry);
    src.start(now);
  }

  private createSpatialOut(relX = 0, dist = 0): AudioNode | null {
    if (!this.ctx || !this.sfxGain) return null;
    const gain = this.ctx.createGain();
    const atten = this.settings.spatialAudio ? Math.max(0.18, 1 / (1 + dist / 200)) : 1;
    gain.gain.value = atten;

    if (this.settings.spatialAudio && typeof this.ctx.createStereoPanner === 'function') {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-0.95, Math.min(0.95, relX / 240));
      gain.connect(panner);
      panner.connect(this.sfxGain);
    } else {
      gain.connect(this.sfxGain);
    }
    return gain;
  }

  playTone(
    freq: number,
    endFreq: number,
    dur: number,
    type: OscillatorType = 'square',
    vol = 0.14,
    relX = 0,
    dist = 0
  ): void {
    if (
      !this.ctx ||
      this.ctx.state !== 'running' ||
      this.settings.muted ||
      this.settings.masterVol <= 0.001 ||
      this.settings.sfxVol <= 0.001
    ) {
      return;
    }
    const out = this.createSpatialOut(relX, dist);
    if (!out) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freq), now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + dur);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  playNoise(dur = 0.09, vol = 0.12, filterFreq = 900, relX = 0, dist = 0): void {
    if (
      !this.ctx ||
      this.ctx.state !== 'running' ||
      this.settings.muted ||
      this.settings.masterVol <= 0.001 ||
      this.settings.sfxVol <= 0.001
    ) {
      return;
    }
    const out = this.createSpatialOut(relX, dist);
    if (!out) return;
    const bufferSize = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const g = this.ctx.createGain();
    const now = this.ctx.currentTime;
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(out);
    src.start(now);
  }

  private sub(text: string, color = '#d6d0e3'): void {
    this.onSubtitle?.(text, color);
  }

  sfxDeny(): void {
    this.playTone(195, 145, 0.09, 'sawtooth', 0.085, 0, 0);
    setTimeout(() => this.playTone(150, 112, 0.13, 'sawtooth', 0.08, 0, 0), 75);
  }

  sfxAttack(relX = 0, dist = 0, style: 'sword' | 'dagger' = 'sword'): void {
    if (style === 'dagger') {
      this.playNoise(0.045, 0.1, 2400, relX, dist);
      this.playTone(620, 260, 0.055, 'square', 0.06, relX, dist);
    } else {
      this.playNoise(0.08, 0.12, 1300, relX, dist);
      this.playTone(280, 95, 0.09, 'sawtooth', 0.09, relX, dist);
      this.playTone(880, 520, 0.06, 'triangle', 0.035, relX, dist);
    }
  }
  sfxCast(relX = 0, dist = 0): void {
    this.playTone(390, 780, 0.12, 'triangle', 0.11, relX, dist);
    this.playTone(580, 1020, 0.16, 'sine', 0.07, relX, dist);
  }
  sfxHit(crit = false, relX = 0, dist = 0): void {
    if (crit) {
      this.playTone(640, 190, 0.14, 'square', 0.13, relX, dist);
      this.playTone(1046.5, 1318.5, 0.16, 'triangle', 0.08, relX, dist);
      this.playNoise(0.11, 0.16, 2000, relX, dist);
      this.sub('Critical strike ring', '#f2b84b');
    } else {
      this.playTone(185, 72, 0.08, 'square', 0.1, relX, dist);
      this.playNoise(0.05, 0.09, 820, relX, dist);
    }
  }
  sfxPlayerHurt(): void {
    this.playTone(165, 52, 0.18, 'sawtooth', 0.17, 0, 0);
    this.playNoise(0.11, 0.15, 480, 0, 0);
    this.sub('Hero struck', '#ff8c99');
  }
  sfxEnemyDie(relX = 0, dist = 0): void {
    this.playTone(230, 55, 0.24, 'sawtooth', 0.11, relX, dist);
    this.playNoise(0.14, 0.11, 600, relX, dist);
  }
  sfxLoot(rare = false, relX = 0, dist = 0): void {
    if (rare) {
      this.playTone(523.25, 659.25, 0.12, 'triangle', 0.12, relX, dist);
      setTimeout(() => this.playTone(783.99, 1046.5, 0.24, 'triangle', 0.13, relX, dist), 75);
      this.sub('Rare relic chimes', '#63a4f5');
    } else {
      this.playTone(720, 960, 0.08, 'square', 0.065, relX, dist);
    }
  }
  sfxPotion(): void {
    this.playTone(340, 620, 0.14, 'sine', 0.12);
    setTimeout(() => this.playTone(520, 880, 0.2, 'triangle', 0.11), 70);
    this.sub('Healing flask uncorked', '#5ec97e');
  }
  sfxLevelUp(): void {
    const notes = [392, 493.88, 587.33, 783.99, 987.77];
    notes.forEach((f, i) => {
      setTimeout(() => this.playTone(f, f * 1.01, 0.2, 'square', 0.09), i * 80);
    });
    this.sub('Level up fanfare', '#f2b84b');
  }
  sfxLever(relX = 0, dist = 0): void {
    this.playNoise(0.14, 0.18, 420, relX, dist);
    this.playTone(180, 95, 0.18, 'square', 0.14, relX, dist);
    setTimeout(() => this.playTone(440, 660, 0.18, 'triangle', 0.1), 110);
    this.sub('Iron lever clanks open', '#f2c977');
  }
  sfxChest(relX = 0, dist = 0): void {
    this.playTone(290, 580, 0.13, 'triangle', 0.12, relX, dist);
    setTimeout(() => this.playTone(580, 880, 0.22, 'triangle', 0.12, relX, dist), 85);
    this.sub('Chest latches spring open', '#f2b84b');
  }
  sfxMimicAmbush(): void {
    this.playNoise(0.18, 0.24, 1500);
    this.playTone(150, 62, 0.35, 'sawtooth', 0.2);
    setTimeout(() => this.playTone(110, 48, 0.38, 'square', 0.16), 130);
    this.sub('Mimic snaps its jaws!', '#ff707f');
  }
  sfxBuy(): void {
    this.playTone(660, 880, 0.08, 'square', 0.08);
    setTimeout(() => this.playTone(880, 1175, 0.14, 'triangle', 0.1), 60);
    this.sub('Coins clink on the counter', '#f2b84b');
  }
  sfxExplosion(relX = 0, dist = 0): void {
    this.playNoise(0.32, 0.24, 300, relX, dist);
    this.playTone(135, 32, 0.3, 'sawtooth', 0.15, relX, dist);
    this.sub('Thunderous blast echoes', '#ff9b52');
  }
  sfxClick(): void {
    this.playTone(580, 460, 0.04, 'square', 0.05);
  }
  sfxMenuMove(): void {
    this.playTone(440, 580, 0.035, 'square', 0.045);
  }
  sfxBossWarn(): void {
    this.playTone(110, 80, 0.45, 'sawtooth', 0.16);
    setTimeout(() => this.playTone(103.83, 62, 0.55, 'sawtooth', 0.16), 210);
    this.sub('Deep wardens horn sounds', '#df69ff');
  }
  sfxFloorClear(): void {
    [329.63, 392, 493.88, 659.25, 783.99].forEach((f, i) => {
      setTimeout(() => this.playTone(f, f, 0.22, 'square', 0.085), i * 85);
    });
    this.sub('Stairs portal seal unlocks!', '#72d4ff');
  }
  sfxStep(): void {
    this.playNoise(0.03, 0.025, 320, 0, 0);
  }
  sfxBrazier(relX = 0, dist = 0): void {
    this.playNoise(0.18, 0.16, 620, relX, dist);
    this.playTone(190, 420, 0.22, 'triangle', 0.12, relX, dist);
    this.sub('Ancient brazier flares alight', '#ffae42');
  }
  sfxPunch(relX = 0, dist = 0): void {
    this.playNoise(0.055, 0.14, 540, relX, dist);
    this.playTone(160, 58, 0.08, 'triangle', 0.12, relX, dist);
  }
  sfxBowShot(relX = 0, dist = 0): void {
    this.playNoise(0.04, 0.08, 2200, relX, dist);
    this.playTone(540, 210, 0.09, 'triangle', 0.09, relX, dist);
  }
  sfxCampfireSave(): void {
    this.playNoise(0.16, 0.09, 750);
    [392, 493.88, 587.33, 783.99].forEach((f, i) => {
      setTimeout(() => this.playTone(f, f * 1.005, 0.22, 'triangle', 0.11), i * 75);
    });
    this.sub('Progress saved at campfire hearth', '#ffbd59');
  }
  sfxTrapSnap(relX = 0, dist = 0): void {
    this.playNoise(0.1, 0.16, 1750, relX, dist);
    this.playTone(260, 88, 0.14, 'sawtooth', 0.12, relX, dist);
    this.sub('Floor trap snaps!', '#ff7070');
  }
  sfxPuzzlePlate(step: number, reset = false): void {
    if (reset) {
      this.playTone(190, 120, 0.2, 'sawtooth', 0.09);
      this.sub('Rune sequence reset', '#ff7e7e');
    } else {
      const f = [440, 554.37, 659.25][Math.max(0, Math.min(2, step - 1))];
      this.playTone(f, f * 1.02, 0.18, 'triangle', 0.11);
    }
  }
  sfxPuzzleSolve(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      setTimeout(() => this.playTone(f, f, 0.24, 'triangle', 0.12), i * 80);
    });
    this.sub('Vault rune seal unlatched!', '#6bf29c');
  }
  sfxNpcSpeak(voice: NpcVoiceId, jitter = 0): void {
    const j = 1 + (jitter - 0.5) * 0.12;
    switch (voice) {
      case 'yap':
        this.playTone(430 * j, 620 * j, 0.06, 'triangle', 0.085);
        this.playTone(860 * j, 980 * j, 0.04, 'sine', 0.03);
        break;
      case 'larp':
        this.playTone(210 * j, 155 * j, 0.08, 'sawtooth', 0.055);
        this.playTone(105 * j, 90 * j, 0.08, 'triangle', 0.055);
        break;
      case 'mi':
        this.playTone(760 * j, 920 * j, 0.055, 'triangle', 0.085);
        this.playTone(1520 * j, 1380 * j, 0.04, 'sine', 0.025);
        break;
      case 'bop':
        this.playTone(320 * j, 470 * j, 0.065, 'sine', 0.1);
        this.playTone(640 * j, 580 * j, 0.04, 'triangle', 0.03);
        break;
      case 'grum':
        this.playTone(135 * j, 98 * j, 0.09, 'sawtooth', 0.055);
        this.playTone(68 * j, 55 * j, 0.09, 'sine', 0.08);
        break;
      case 'pip':
        this.playTone(620 * j, 520 * j, 0.07, 'sine', 0.075);
        this.playTone(930 * j, 780 * j, 0.06, 'triangle', 0.028);
        break;
    }
  }

  dispose(): void {
    if (this.musicTimer !== null) {
      clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
    this.onSubtitle = undefined;
    try {
      this.ctx?.close();
    } catch {
      // ignore
    }
    this.ctx = null;
  }
}
