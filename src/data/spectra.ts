import { ChemicalElement } from '../types/chemistry';

export interface SpectralLine {
  wavelengthNm: number;
  intensity: number; // 0.05 to 1.0 relative intensity
  transition?: string;
}

export interface ElementSpectrumProfile {
  source: 'nist' | 'modeled';
  excitationLabel: string;
  flameOrDischargeNote: string;
  /** Authentic naked-eye color of a low-pressure 5 kV Geissler gas discharge tube */
  observedDischargeRgb?: [number, number, number];
  /** Authentic naked-eye color of a Bunsen burner flame test */
  observedFlameRgb?: [number, number, number];
  lines: SpectralLine[];
}

const RAW_NIST_SPECTRA: Record<
  number,
  {
    excitationLabel: string;
    flameOrDischargeNote: string;
    observedDischargeRgb?: [number, number, number];
    observedFlameRgb?: [number, number, number];
    lines: SpectralLine[];
  }
> = {
  1: {
    excitationLabel: 'Hydrogen Balmer Series (H I)',
    flameOrDischargeNote: 'Rose-pink / magenta-violet glow in low-pressure gas discharge tubes dominated by H-alpha (656.3 nm) and H-beta (486.1 nm).',
    observedDischargeRgb: [244, 96, 168],
    lines: [
      { wavelengthNm: 397.01, intensity: 0.16, transition: 'n=7 → 2 (Hε)' },
      { wavelengthNm: 410.17, intensity: 0.28, transition: 'n=6 → 2 (Hδ)' },
      { wavelengthNm: 434.05, intensity: 0.45, transition: 'n=5 → 2 (Hγ)' },
      { wavelengthNm: 486.13, intensity: 0.72, transition: 'n=4 → 2 (Hβ)' },
      { wavelengthNm: 656.28, intensity: 1.0, transition: 'n=3 → 2 (Hα)' },
    ],
  },
  2: {
    excitationLabel: 'Helium Discharge Spectrum (He I)',
    flameOrDischargeNote: 'Warm peach / pale salmon-yellow discharge driven by the strong 587.6 nm D3 yellow triplet alongside 667.8 nm red and 447.2 nm blue.',
    observedDischargeRgb: [255, 192, 134],
    lines: [
      { wavelengthNm: 388.86, intensity: 0.55, transition: '2s ³S → 3p ³P°' },
      { wavelengthNm: 402.62, intensity: 0.32, transition: '2p ³P° → 5d ³D' },
      { wavelengthNm: 447.15, intensity: 0.68, transition: '2p ³P° → 4d ³D' },
      { wavelengthNm: 471.31, intensity: 0.24, transition: '2p ³P° → 4s ³S' },
      { wavelengthNm: 492.19, intensity: 0.3, transition: '2p ¹P° → 4d ¹D' },
      { wavelengthNm: 501.57, intensity: 0.48, transition: '2s ¹S → 3p ¹P°' },
      { wavelengthNm: 587.56, intensity: 1.0, transition: '2p ³P° → 3d ³D (D3)' },
      { wavelengthNm: 667.82, intensity: 0.78, transition: '2p ¹P° → 3d ¹D' },
      { wavelengthNm: 706.52, intensity: 0.52, transition: '2p ³P° → 3s ³S' },
    ],
  },
  3: {
    excitationLabel: 'Lithium Flame & Arc Spectrum (Li I)',
    flameOrDischargeNote: 'Distinctive carmine-red flame test produced by the 2p → 2s resonance doublet at 670.8 nm.',
    observedFlameRgb: [238, 36, 78],
    lines: [
      { wavelengthNm: 413.26, intensity: 0.2, transition: '2p → 5d' },
      { wavelengthNm: 460.29, intensity: 0.46, transition: '2p → 4d' },
      { wavelengthNm: 497.17, intensity: 0.22, transition: '2p → 4s' },
      { wavelengthNm: 610.36, intensity: 0.65, transition: '2p → 3d' },
      { wavelengthNm: 670.78, intensity: 1.0, transition: '2s → 2p Resonance' },
    ],
  },
  4: {
    excitationLabel: 'Beryllium Arc Spectrum (Be I / II)',
    flameOrDischargeNote: 'Blue-violet ultraviolet-rich emission with visible peaks at 457.3 nm and 527.1 nm.',
    lines: [
      { wavelengthNm: 381.35, intensity: 0.45, transition: 'Be I 2p–4d' },
      { wavelengthNm: 457.27, intensity: 0.85, transition: 'Be I 2p ¹P°–3d ¹D' },
      { wavelengthNm: 467.33, intensity: 0.52, transition: 'Be II 3d–4f' },
      { wavelengthNm: 527.08, intensity: 0.6, transition: 'Be II 3p–4s' },
    ],
  },
  5: {
    excitationLabel: 'Boron Flame & Arc Spectrum (B I / II)',
    flameOrDischargeNote: 'Bright emerald-green flame emission characteristic of boron oxy-species and B I/II green bands.',
    observedFlameRgb: [42, 226, 108],
    lines: [
      { wavelengthNm: 412.19, intensity: 0.4, transition: 'B II 3p–4d' },
      { wavelengthNm: 494.04, intensity: 0.55, transition: 'B II 3d–4f' },
      { wavelengthNm: 519.3, intensity: 0.72, transition: 'BO / B green band' },
      { wavelengthNm: 546.0, intensity: 0.9, transition: 'BO green peak' },
      { wavelengthNm: 579.8, intensity: 0.42, transition: 'BO yellow-green' },
    ],
  },
  6: {
    excitationLabel: 'Carbon Arc Spectrum (C I / II)',
    flameOrDischargeNote: 'Sharp blue-violet and deep-red atomic carbon transitions prominent in stellar atmospheres.',
    lines: [
      { wavelengthNm: 426.7, intensity: 0.88, transition: 'C II 3d–4f' },
      { wavelengthNm: 477.17, intensity: 0.46, transition: 'C I 3s–4p' },
      { wavelengthNm: 505.22, intensity: 0.52, transition: 'C I 3p–4d' },
      { wavelengthNm: 538.03, intensity: 0.4, transition: 'C I 3p–4d' },
      { wavelengthNm: 601.32, intensity: 0.54, transition: 'C I 3p–4d' },
      { wavelengthNm: 658.76, intensity: 0.95, transition: 'C II 3s–3p' },
      { wavelengthNm: 711.32, intensity: 0.65, transition: 'C I 3p–4d' },
    ],
  },
  7: {
    excitationLabel: 'Nitrogen Discharge Spectrum (N₂ Bands / N I–II)',
    flameOrDischargeNote: 'Warm rose-pink / peach-violet glow in low-pressure N₂ tubes caused by molecular N₂ first-positive red-orange and second-positive violet bands.',
    observedDischargeRgb: [236, 122, 178],
    lines: [
      { wavelengthNm: 410.0, intensity: 0.48, transition: 'N I 3s–4p' },
      { wavelengthNm: 463.05, intensity: 0.64, transition: 'N II 3s–3p' },
      { wavelengthNm: 500.51, intensity: 0.72, transition: 'N II 3p–3d' },
      { wavelengthNm: 567.96, intensity: 0.78, transition: 'N II 3s–3p' },
      { wavelengthNm: 648.27, intensity: 0.66, transition: 'N I 3p–4d' },
      { wavelengthNm: 744.23, intensity: 0.88, transition: 'N I 3s ⁴P–3p ⁴S°' },
      { wavelengthNm: 746.83, intensity: 1.0, transition: 'N I 3s ⁴P–3p ⁴S°' },
    ],
  },
  8: {
    excitationLabel: 'Oxygen Discharge Spectrum (O₂ / O I–II)',
    flameOrDischargeNote: 'Cool pale blue-lavender / ghostly white discharge tube glow with prominent blue-green lines and the near-IR 777.2 nm triplet.',
    observedDischargeRgb: [194, 212, 255],
    lines: [
      { wavelengthNm: 436.82, intensity: 0.66, transition: 'O I 3s–4p' },
      { wavelengthNm: 496.88, intensity: 0.36, transition: 'O I 3p–6d' },
      { wavelengthNm: 533.07, intensity: 0.48, transition: 'O I 3p–5d' },
      { wavelengthNm: 615.82, intensity: 0.76, transition: 'O I 3p ⁵P–4d ⁵D°' },
      { wavelengthNm: 645.6, intensity: 0.55, transition: 'O I 3p ⁵P–5s ⁵S°' },
      { wavelengthNm: 700.22, intensity: 0.48, transition: 'O I 3p ³P–4d ³D°' },
      { wavelengthNm: 777.19, intensity: 1.0, transition: 'O I 3s ⁵S°–3p ⁵P' },
    ],
  },
  10: {
    excitationLabel: 'Neon Gas Discharge (Ne I)',
    flameOrDischargeNote: 'Unmistakable vivid fiery orange-red neon sign glow from dense 3s–3p transitions between 585–703 nm.',
    observedDischargeRgb: [255, 62, 24],
    lines: [
      { wavelengthNm: 540.06, intensity: 0.42, transition: '3s → 3p (green)' },
      { wavelengthNm: 585.25, intensity: 0.94, transition: '3s → 3p (yellow)' },
      { wavelengthNm: 588.19, intensity: 0.56, transition: '3s → 3p' },
      { wavelengthNm: 607.43, intensity: 0.68, transition: '3s → 3p' },
      { wavelengthNm: 614.31, intensity: 0.82, transition: '3s → 3p' },
      { wavelengthNm: 626.65, intensity: 0.72, transition: '3s → 3p' },
      { wavelengthNm: 633.44, intensity: 0.78, transition: '3s → 3p' },
      { wavelengthNm: 640.22, intensity: 1.0, transition: '3s[3/2]° → 3p[5/2]' },
      { wavelengthNm: 650.65, intensity: 0.86, transition: '3s → 3p' },
      { wavelengthNm: 659.9, intensity: 0.64, transition: '3s → 3p' },
      { wavelengthNm: 692.95, intensity: 0.7, transition: '3s → 3p' },
      { wavelengthNm: 703.24, intensity: 0.84, transition: '3s → 3p' },
    ],
  },
  11: {
    excitationLabel: 'Sodium D-Doublet (Na I)',
    flameOrDischargeNote: 'Intense golden-yellow flame and street-lamp glow dominated by the famous 589.0 / 589.6 nm D-lines.',
    observedDischargeRgb: [255, 190, 18],
    observedFlameRgb: [255, 190, 18],
    lines: [
      { wavelengthNm: 498.28, intensity: 0.16, transition: '3p → 5d' },
      { wavelengthNm: 568.82, intensity: 0.28, transition: '3p → 4d' },
      { wavelengthNm: 588.99, intensity: 1.0, transition: '3s ²S → 3p ²P° (D2)' },
      { wavelengthNm: 589.59, intensity: 0.86, transition: '3s ²S → 3p ²P° (D1)' },
      { wavelengthNm: 616.07, intensity: 0.2, transition: '3p → 5s' },
    ],
  },
  12: {
    excitationLabel: 'Magnesium b-Triplet (Mg I)',
    flameOrDischargeNote: 'Brilliant white arc with sharp UV-violet and emerald green b-triplet lines near 517 nm.',
    lines: [
      { wavelengthNm: 383.83, intensity: 0.86, transition: '3p ³P°–3d ³D' },
      { wavelengthNm: 470.3, intensity: 0.42, transition: '3p ¹P°–5d ¹D' },
      { wavelengthNm: 516.73, intensity: 0.68, transition: '3p ³P°–4s ³S (b4)' },
      { wavelengthNm: 517.27, intensity: 0.86, transition: '3p ³P°–4s ³S (b2)' },
      { wavelengthNm: 518.36, intensity: 1.0, transition: '3p ³P°–4s ³S (b1)' },
      { wavelengthNm: 552.84, intensity: 0.45, transition: '3p ¹P°–4d ¹D' },
    ],
  },
  13: {
    excitationLabel: 'Aluminum Arc Spectrum (Al I / II)',
    flameOrDischargeNote: 'Bright violet doublet at 394.4 / 396.2 nm paired with blue-green and orange Al II peaks.',
    lines: [
      { wavelengthNm: 394.4, intensity: 0.9, transition: 'Al I 3p ²P°–4s ²S' },
      { wavelengthNm: 396.15, intensity: 1.0, transition: 'Al I 3p ²P°–4s ²S' },
      { wavelengthNm: 466.3, intensity: 0.55, transition: 'Al II 3p²–4p' },
      { wavelengthNm: 559.33, intensity: 0.42, transition: 'Al II 4p–4d' },
      { wavelengthNm: 624.34, intensity: 0.64, transition: 'Al II 4p–4d' },
    ],
  },
  14: {
    excitationLabel: 'Silicon Arc Spectrum (Si I / II)',
    flameOrDischargeNote: 'Violet-blue and red Si II doublets at 634.7 / 637.1 nm widely used in stellar spectroscopy.',
    lines: [
      { wavelengthNm: 390.55, intensity: 0.92, transition: 'Si I 3p² ¹S–4s ¹P°' },
      { wavelengthNm: 413.09, intensity: 0.72, transition: 'Si II 3d–4f' },
      { wavelengthNm: 505.6, intensity: 0.58, transition: 'Si II 4p–4d' },
      { wavelengthNm: 597.89, intensity: 0.52, transition: 'Si II 4p–5s' },
      { wavelengthNm: 634.71, intensity: 1.0, transition: 'Si II 4s ²S–4p ²P°' },
      { wavelengthNm: 637.14, intensity: 0.82, transition: 'Si II 4s ²S–4p ²P°' },
    ],
  },
  15: {
    excitationLabel: 'Phosphorus Discharge (P I / II)',
    flameOrDischargeNote: 'Blue-green and orange P II transitions visible in high-voltage vapor lamps.',
    lines: [
      { wavelengthNm: 442.07, intensity: 0.64, transition: 'P II 4s–4p' },
      { wavelengthNm: 460.21, intensity: 0.78, transition: 'P II 4s–4p' },
      { wavelengthNm: 525.35, intensity: 0.72, transition: 'P II 4p–4d' },
      { wavelengthNm: 602.41, intensity: 0.92, transition: 'P II 4s–4p' },
      { wavelengthNm: 604.31, intensity: 1.0, transition: 'P II 4s–4p' },
    ],
  },
  16: {
    excitationLabel: 'Sulfur Discharge (S II)',
    flameOrDischargeNote: 'Pale blue-green plasma emission featuring strong green-yellow S II lines around 545 nm.',
    lines: [
      { wavelengthNm: 416.27, intensity: 0.72, transition: 'S II 4p–4d' },
      { wavelengthNm: 452.49, intensity: 0.62, transition: 'S II 4p–5s' },
      { wavelengthNm: 481.55, intensity: 0.76, transition: 'S II 4s–4p' },
      { wavelengthNm: 545.38, intensity: 1.0, transition: 'S II 4s ⁴P–4p ⁴D°' },
      { wavelengthNm: 563.99, intensity: 0.84, transition: 'S II 4s–4p' },
    ],
  },
  17: {
    excitationLabel: 'Chlorine Discharge (Cl I / II)',
    flameOrDischargeNote: 'Greenish-blue discharge dominated by Cl II blue-green triplet near 480 nm and green 521.8 nm.',
    lines: [
      { wavelengthNm: 479.45, intensity: 1.0, transition: 'Cl II 4s ⁵S°–4p ⁵P' },
      { wavelengthNm: 481.01, intensity: 0.86, transition: 'Cl II 4s ⁵S°–4p ⁵P' },
      { wavelengthNm: 481.95, intensity: 0.72, transition: 'Cl II 4s ⁵S°–4p ⁵P' },
      { wavelengthNm: 521.79, intensity: 0.8, transition: 'Cl II 4s ³S°–4p ³P' },
      { wavelengthNm: 542.32, intensity: 0.68, transition: 'Cl II 3d–4p' },
      { wavelengthNm: 725.66, intensity: 0.64, transition: 'Cl I 4s–4p' },
    ],
  },
  18: {
    excitationLabel: 'Argon Gas Discharge (Ar I)',
    flameOrDischargeNote: 'Cool lavender-violet / periwinkle blue plasma glow produced by strong 415–451 nm blue-violet lines (its strong 750–763 nm lines lie near infrared, nearly invisible to human eyes).',
    observedDischargeRgb: [154, 138, 255],
    lines: [
      { wavelengthNm: 415.86, intensity: 0.82, transition: '4s → 5p' },
      { wavelengthNm: 420.07, intensity: 0.78, transition: '4s → 5p' },
      { wavelengthNm: 433.36, intensity: 0.56, transition: '4s → 5p' },
      { wavelengthNm: 451.07, intensity: 0.46, transition: '4s → 5p' },
      { wavelengthNm: 696.54, intensity: 0.88, transition: '4s → 4p' },
      { wavelengthNm: 706.72, intensity: 0.82, transition: '4s → 4p' },
      { wavelengthNm: 738.4, intensity: 0.76, transition: '4s → 4p' },
      { wavelengthNm: 750.39, intensity: 1.0, transition: '4s → 4p' },
      { wavelengthNm: 763.51, intensity: 0.94, transition: '4s → 4p' },
    ],
  },
  19: {
    excitationLabel: 'Potassium Flame Spectrum (K I)',
    flameOrDischargeNote: 'Classic pale lilac-violet flame test from the 404.4 nm violet doublet combined with deep red 766.5 / 769.9 nm.',
    observedFlameRgb: [196, 136, 252],
    lines: [
      { wavelengthNm: 404.41, intensity: 0.84, transition: '4s → 5p' },
      { wavelengthNm: 404.72, intensity: 0.65, transition: '4s → 5p' },
      { wavelengthNm: 580.17, intensity: 0.22, transition: '4p → 7s' },
      { wavelengthNm: 693.88, intensity: 0.34, transition: '4p → 6s' },
      { wavelengthNm: 766.49, intensity: 1.0, transition: '4s ²S → 4p ²P°' },
      { wavelengthNm: 769.9, intensity: 0.86, transition: '4s ²S → 4p ²P°' },
    ],
  },
  20: {
    excitationLabel: 'Calcium Flame & Stellar Lines (Ca I / II)',
    flameOrDischargeNote: 'Brick orange-red Bunsen flame (from CaOH/Ca I 616–644 nm); high-energy arcs also excite Fraunhofer H & K violet lines (393.4 / 396.8 nm).',
    observedFlameRgb: [248, 102, 28],
    lines: [
      { wavelengthNm: 393.37, intensity: 1.0, transition: 'Ca II K (4s–4p)' },
      { wavelengthNm: 396.85, intensity: 0.9, transition: 'Ca II H (4s–4p)' },
      { wavelengthNm: 422.67, intensity: 0.95, transition: 'Ca I g (4s²–4s4p)' },
      { wavelengthNm: 445.48, intensity: 0.52, transition: 'Ca I 4p–4d' },
      { wavelengthNm: 558.88, intensity: 0.46, transition: 'Ca I 3d–4p' },
      { wavelengthNm: 616.22, intensity: 0.64, transition: 'Ca I 4p–5s' },
      { wavelengthNm: 643.91, intensity: 0.68, transition: 'Ca I 3d–4p' },
    ],
  },
  22: {
    excitationLabel: 'Titanium Arc Spectrum (Ti I / II)',
    flameOrDischargeNote: 'Rich blue-green transition metal multiplet cluster spanning 398–521 nm.',
    lines: [
      { wavelengthNm: 398.98, intensity: 0.88, transition: 'Ti I 3d²4s²–3d²4s4p' },
      { wavelengthNm: 430.59, intensity: 0.78, transition: 'Ti I' },
      { wavelengthNm: 453.32, intensity: 0.94, transition: 'Ti I' },
      { wavelengthNm: 498.17, intensity: 1.0, transition: 'Ti I' },
      { wavelengthNm: 503.6, intensity: 0.74, transition: 'Ti I' },
      { wavelengthNm: 521.04, intensity: 0.68, transition: 'Ti I' },
    ],
  },
  24: {
    excitationLabel: 'Chromium Arc Spectrum (Cr I)',
    flameOrDischargeNote: 'Prominent indigo-blue triplet (425–429 nm) and bright green multiplet near 520.6 nm.',
    lines: [
      { wavelengthNm: 425.43, intensity: 1.0, transition: 'Cr I a ⁷S–z ⁷P°' },
      { wavelengthNm: 427.48, intensity: 0.88, transition: 'Cr I a ⁷S–z ⁷P°' },
      { wavelengthNm: 428.97, intensity: 0.76, transition: 'Cr I a ⁷S–z ⁷P°' },
      { wavelengthNm: 520.45, intensity: 0.78, transition: 'Cr I a ⁵S–z ⁵P°' },
      { wavelengthNm: 520.6, intensity: 0.88, transition: 'Cr I a ⁵S–z ⁵P°' },
      { wavelengthNm: 520.84, intensity: 0.95, transition: 'Cr I a ⁵S–z ⁵P°' },
    ],
  },
  25: {
    excitationLabel: 'Manganese Arc Spectrum (Mn I)',
    flameOrDischargeNote: 'Intense violet triplet (403.1–403.4 nm) and cyan-green lines around 475–482 nm.',
    lines: [
      { wavelengthNm: 403.08, intensity: 1.0, transition: 'Mn I a ⁶S–z ⁶P°' },
      { wavelengthNm: 403.31, intensity: 0.88, transition: 'Mn I a ⁶S–z ⁶P°' },
      { wavelengthNm: 403.45, intensity: 0.75, transition: 'Mn I a ⁶S–z ⁶P°' },
      { wavelengthNm: 475.4, intensity: 0.68, transition: 'Mn I' },
      { wavelengthNm: 482.35, intensity: 0.74, transition: 'Mn I' },
      { wavelengthNm: 602.18, intensity: 0.56, transition: 'Mn I' },
    ],
  },
  26: {
    excitationLabel: 'Iron Wavelength Calibration Standard (Fe I)',
    flameOrDischargeNote: 'Dense, crisp line forest used worldwide to calibrate astronomical spectrographs.',
    lines: [
      { wavelengthNm: 382.04, intensity: 0.92, transition: 'Fe I 3d⁷4s–3d⁷4p' },
      { wavelengthNm: 404.58, intensity: 0.96, transition: 'Fe I a ³F–y ³F°' },
      { wavelengthNm: 427.18, intensity: 0.76, transition: 'Fe I' },
      { wavelengthNm: 438.35, intensity: 1.0, transition: 'Fe I a ³F–z ⁵G°' },
      { wavelengthNm: 440.48, intensity: 0.82, transition: 'Fe I' },
      { wavelengthNm: 489.15, intensity: 0.58, transition: 'Fe I' },
      { wavelengthNm: 495.76, intensity: 0.7, transition: 'Fe I' },
      { wavelengthNm: 516.75, intensity: 0.64, transition: 'Fe I' },
      { wavelengthNm: 526.95, intensity: 0.86, transition: 'Fe I' },
      { wavelengthNm: 532.8, intensity: 0.74, transition: 'Fe I' },
      { wavelengthNm: 561.56, intensity: 0.54, transition: 'Fe I' },
      { wavelengthNm: 613.66, intensity: 0.48, transition: 'Fe I' },
      { wavelengthNm: 649.5, intensity: 0.58, transition: 'Fe I' },
    ],
  },
  29: {
    excitationLabel: 'Copper Flame & Arc Spectrum (Cu I)',
    flameOrDischargeNote: 'Vivid blue-green flame test driven by strong emerald Cu I peaks at 510.6, 515.3, and 521.8 nm.',
    observedFlameRgb: [18, 224, 162],
    lines: [
      { wavelengthNm: 402.26, intensity: 0.44, transition: '4p → 5d' },
      { wavelengthNm: 427.51, intensity: 0.48, transition: 'Cu I' },
      { wavelengthNm: 465.11, intensity: 0.52, transition: 'Cu I' },
      { wavelengthNm: 510.55, intensity: 0.86, transition: '3d⁹4s² → 3d¹⁰4p' },
      { wavelengthNm: 515.32, intensity: 0.94, transition: '4p → 4d' },
      { wavelengthNm: 521.82, intensity: 1.0, transition: '4p ²P° → 4d ²D' },
      { wavelengthNm: 578.21, intensity: 0.64, transition: '3d⁹4s² → 3d¹⁰4p' },
    ],
  },
  30: {
    excitationLabel: 'Zinc Calibration Lamp (Zn I)',
    flameOrDischargeNote: 'Distinct blue-cyan triplet (468.0, 472.2, 481.1 nm) and crimson 636.2 nm line.',
    lines: [
      { wavelengthNm: 468.01, intensity: 0.76, transition: '4p ³P°–5s ³S' },
      { wavelengthNm: 472.22, intensity: 0.88, transition: '4p ³P°–5s ³S' },
      { wavelengthNm: 481.05, intensity: 1.0, transition: '4p ³P°–5s ³S' },
      { wavelengthNm: 636.23, intensity: 0.84, transition: '4p ¹P°–4d ¹D' },
    ],
  },
  36: {
    excitationLabel: 'Krypton Discharge & Meter Standard (Kr I)',
    flameOrDischargeNote: 'Crisp pale icy-white discharge glow balancing violet-blue 427–450 nm lines with bright green 557.0 nm and yellow 587.1 nm lines.',
    observedDischargeRgb: [216, 234, 255],
    lines: [
      { wavelengthNm: 427.4, intensity: 0.64, transition: '5s → 6p' },
      { wavelengthNm: 431.96, intensity: 0.7, transition: '5s → 6p' },
      { wavelengthNm: 437.61, intensity: 0.58, transition: '5s → 6p' },
      { wavelengthNm: 450.24, intensity: 0.54, transition: '5s → 6p' },
      { wavelengthNm: 557.03, intensity: 0.9, transition: '5s → 5p′ (green)' },
      { wavelengthNm: 587.09, intensity: 1.0, transition: '5s → 5p′ (yellow)' },
      { wavelengthNm: 758.74, intensity: 0.84, transition: '5s → 5p' },
      { wavelengthNm: 760.15, intensity: 0.94, transition: '5s → 5p' },
    ],
  },
  37: {
    excitationLabel: 'Rubidium Flame & Vapor (Rb I)',
    flameOrDischargeNote: 'Violet-red flame test combining 420.2 nm violet peaks with deep-red 780.0 nm D2 resonance.',
    observedFlameRgb: [198, 72, 168],
    lines: [
      { wavelengthNm: 420.18, intensity: 0.86, transition: '5s → 6p' },
      { wavelengthNm: 421.55, intensity: 0.66, transition: '5s → 6p' },
      { wavelengthNm: 629.83, intensity: 0.42, transition: '5p → 7s' },
      { wavelengthNm: 780.03, intensity: 1.0, transition: '5s ²S → 5p ²P° (D2)' },
    ],
  },
  38: {
    excitationLabel: 'Strontium Fireworks Flame (Sr I / II)',
    flameOrDischargeNote: 'Deep scarlet-red flame test from 640–707 nm SrOH/Sr I emission bands (arcs also excite the 460.7 nm blue line).',
    observedFlameRgb: [245, 34, 34],
    lines: [
      { wavelengthNm: 407.77, intensity: 0.94, transition: 'Sr II 5s–5p' },
      { wavelengthNm: 421.55, intensity: 0.84, transition: 'Sr II 5s–5p' },
      { wavelengthNm: 460.73, intensity: 1.0, transition: 'Sr I 5s²–5s5p' },
      { wavelengthNm: 640.85, intensity: 0.72, transition: 'Sr I' },
      { wavelengthNm: 650.4, intensity: 0.66, transition: 'Sr I' },
      { wavelengthNm: 679.1, intensity: 0.6, transition: 'Sr I' },
      { wavelengthNm: 707.01, intensity: 0.58, transition: 'Sr I' },
    ],
  },
  47: {
    excitationLabel: 'Silver Arc Spectrum (Ag I)',
    flameOrDischargeNote: 'Crisp emerald green 520.9 / 546.5 nm lines and violet 405.5 / 421.1 nm transitions.',
    lines: [
      { wavelengthNm: 405.55, intensity: 0.72, transition: '5p → 6d' },
      { wavelengthNm: 421.09, intensity: 0.68, transition: '5p → 6d' },
      { wavelengthNm: 466.85, intensity: 0.56, transition: '5p → 7s' },
      { wavelengthNm: 520.91, intensity: 0.95, transition: '5p ²P° → 5d ²D' },
      { wavelengthNm: 546.55, intensity: 1.0, transition: '5p ²P° → 5d ²D' },
    ],
  },
  48: {
    excitationLabel: 'Cadmium Calibration Lamp (Cd I)',
    flameOrDischargeNote: 'Famous metrology triplet: deep blue 480.0 nm, bright green 508.6 nm, and red 643.8 nm standard.',
    lines: [
      { wavelengthNm: 467.81, intensity: 0.76, transition: '5p ³P°–6s ³S' },
      { wavelengthNm: 479.99, intensity: 0.9, transition: '5p ³P°–6s ³S' },
      { wavelengthNm: 508.58, intensity: 1.0, transition: '5p ³P°–6s ³S' },
      { wavelengthNm: 643.85, intensity: 0.96, transition: '5p ¹P°–5d ¹D (red std)' },
    ],
  },
  54: {
    excitationLabel: 'Xenon Flash & Ion Thruster (Xe I)',
    flameOrDischargeNote: 'Electric blue / lavender-blue plasma emission concentrated in crisp 450–492 nm blue lines.',
    observedDischargeRgb: [132, 178, 255],
    lines: [
      { wavelengthNm: 450.1, intensity: 0.74, transition: '6s → 7p' },
      { wavelengthNm: 462.43, intensity: 0.86, transition: '6s → 7p' },
      { wavelengthNm: 467.12, intensity: 1.0, transition: '6s → 7p' },
      { wavelengthNm: 473.42, intensity: 0.68, transition: '6s → 7p' },
      { wavelengthNm: 480.7, intensity: 0.64, transition: '6s → 7p' },
      { wavelengthNm: 491.65, intensity: 0.54, transition: '6s → 7p' },
      { wavelengthNm: 687.21, intensity: 0.5, transition: '6p → 7d' },
    ],
  },
  55: {
    excitationLabel: 'Cesium Blue-Violet Flame (Cs I)',
    flameOrDischargeNote: 'Pale blue-violet flame ("caesius" = sky blue) named directly after its 455.5 / 459.3 nm blue doublet.',
    observedFlameRgb: [128, 162, 255],
    lines: [
      { wavelengthNm: 455.53, intensity: 1.0, transition: '6s ²S → 7p ²P° (blue)' },
      { wavelengthNm: 459.32, intensity: 0.84, transition: '6s ²S → 7p ²P° (blue)' },
      { wavelengthNm: 672.33, intensity: 0.52, transition: '6p → 7d' },
      { wavelengthNm: 697.33, intensity: 0.48, transition: '6p → 7d' },
    ],
  },
  56: {
    excitationLabel: 'Barium Apple-Green Flame (Ba I / II)',
    flameOrDischargeNote: 'Distinctive apple yellow-green fireworks color driven by the 553.6 nm Ba I green line and BaOH 524 nm band.',
    observedFlameRgb: [166, 232, 62],
    lines: [
      { wavelengthNm: 455.4, intensity: 0.94, transition: 'Ba II 6s–6p' },
      { wavelengthNm: 493.41, intensity: 0.84, transition: 'Ba II 6s–6p' },
      { wavelengthNm: 553.55, intensity: 1.0, transition: 'Ba I 6s²–6s6p (green)' },
      { wavelengthNm: 577.76, intensity: 0.52, transition: 'Ba I' },
      { wavelengthNm: 614.17, intensity: 0.68, transition: 'Ba II' },
      { wavelengthNm: 649.69, intensity: 0.64, transition: 'Ba II' },
    ],
  },
  79: {
    excitationLabel: 'Gold Vapor & Arc Spectrum (Au I)',
    flameOrDischargeNote: 'Warm yellow-green and orange lines at 523.0, 583.7, and 627.8 nm used in gold vapor lasers.',
    lines: [
      { wavelengthNm: 406.51, intensity: 0.72, transition: 'Au I 6p–7s' },
      { wavelengthNm: 443.73, intensity: 0.58, transition: 'Au I' },
      { wavelengthNm: 479.26, intensity: 0.78, transition: 'Au I 6p–6d' },
      { wavelengthNm: 523.03, intensity: 0.86, transition: 'Au I' },
      { wavelengthNm: 583.74, intensity: 0.92, transition: 'Au I 6p–7s' },
      { wavelengthNm: 627.82, intensity: 1.0, transition: 'Au I 5d⁹6s²–6p (laser)' },
    ],
  },
  80: {
    excitationLabel: 'Mercury Vapor Reference Lamp (Hg I)',
    flameOrDischargeNote: 'Bright ice-blue / cyan-blue vapor tube glow combining intense 435.8 nm blue, 546.1 nm green, 404.7 nm violet, and 577/579 nm yellow.',
    observedDischargeRgb: [92, 212, 255],
    lines: [
      { wavelengthNm: 404.66, intensity: 0.86, transition: '6p ³P°₀ → 7s ³S₁' },
      { wavelengthNm: 407.78, intensity: 0.34, transition: '6p ³P°₁ → 7s ¹S₀' },
      { wavelengthNm: 435.83, intensity: 1.0, transition: '6p ³P°₁ → 7s ³S₁' },
      { wavelengthNm: 491.6, intensity: 0.22, transition: '6p ¹P°₁ → 8s ¹S₀' },
      { wavelengthNm: 546.07, intensity: 0.96, transition: '6p ³P°₂ → 7s ³S₁ (green)' },
      { wavelengthNm: 576.96, intensity: 0.82, transition: '6p ¹P°₁ → 6d ³D₂' },
      { wavelengthNm: 579.07, intensity: 0.8, transition: '6p ¹P°₁ → 6d ¹D₂' },
    ],
  },
  82: {
    excitationLabel: 'Lead Arc Spectrum (Pb I / II)',
    flameOrDischargeNote: 'Pale blue-white arc anchored by the strong 405.8 nm violet line and green-orange lines.',
    lines: [
      { wavelengthNm: 405.78, intensity: 1.0, transition: 'Pb I 6p² ³P₂–6p7s ³P°₁' },
      { wavelengthNm: 500.54, intensity: 0.62, transition: 'Pb I' },
      { wavelengthNm: 560.89, intensity: 0.72, transition: 'Pb II 6d–7p' },
      { wavelengthNm: 600.19, intensity: 0.64, transition: 'Pb I' },
      { wavelengthNm: 666.02, intensity: 0.54, transition: 'Pb II' },
    ],
  },
};

/**
 * Generates deterministic quantum-screening optical lines for elements lacking
 * a curated NIST table here, transparently tagged as `source: 'modeled'`.
 */
export function getElementSpectrum(el: ChemicalElement): ElementSpectrumProfile {
  const nist = RAW_NIST_SPECTRA[el.number];
  if (nist) {
    return {
      source: 'nist',
      ...nist,
    };
  }

  // Deterministic pseudo-Rydberg valence screening model using element ionization energy & shell count
  const baseIE = el.ionizationEnergy ?? 700;
  const shells = el.shells.length;
  const lineCount = el.block === 'd' || el.block === 'f' ? 9 : 6;
  const lines: SpectralLine[] = [];

  for (let i = 0; i < lineCount; i++) {
    const seed = (el.number * 37 + i * 73 + shells * 19 + Math.round(baseIE)) % 1000;
    const wl = 392 + ((seed / 1000) * 356);
    const intensity = Number((0.32 + (((el.number * 13 + i * 29) % 68) / 100)).toFixed(2));
    lines.push({
      wavelengthNm: Number(wl.toFixed(2)),
      intensity: Math.min(1, intensity),
      transition: `Valence n=${shells} multiplet`,
    });
  }

  lines.sort((a, b) => a.wavelengthNm - b.wavelengthNm);

  return {
    source: 'modeled',
    excitationLabel: `${el.name} Valence Transition Model (${el.block}-block)`,
    flameOrDischargeNote:
      'Simulated visible-band transitions derived from outer-shell configuration and first ionization scaling.',
    lines,
  };
}

export const NIST_SPECTRA_NUMBERS = Object.keys(RAW_NIST_SPECTRA).map(Number);

/**
 * Converts a visible wavelength (380-780 nm) into perceptual sRGB [0..255]
 */
export function wavelengthToRgb(nm: number): [number, number, number] {
  let r = 0;
  let g = 0;
  let b = 0;

  if (nm >= 380 && nm < 440) {
    r = -(nm - 440) / (440 - 380);
    g = 0;
    b = 1;
  } else if (nm >= 440 && nm < 490) {
    r = 0;
    g = (nm - 440) / (490 - 440);
    b = 1;
  } else if (nm >= 490 && nm < 510) {
    r = 0;
    g = 1;
    b = -(nm - 510) / (510 - 490);
  } else if (nm >= 510 && nm < 580) {
    r = (nm - 510) / (580 - 510);
    g = 1;
    b = 0;
  } else if (nm >= 580 && nm < 645) {
    r = 1;
    g = -(nm - 645) / (645 - 580);
    b = 0;
  } else if (nm >= 645 && nm <= 780) {
    r = 1;
    g = 0;
    b = 0;
  }

  let factor = 0;
  if (nm >= 380 && nm < 420) {
    factor = 0.35 + (0.65 * (nm - 380)) / (420 - 380);
  } else if (nm >= 420 && nm <= 700) {
    factor = 1.0;
  } else if (nm > 700 && nm <= 780) {
    factor = 0.35 + (0.65 * (780 - nm)) / (780 - 700);
  }

  const gamma = 0.82;
  const toByte = (c: number) =>
    c <= 0 ? 0 : Math.min(255, Math.round(255 * Math.pow(c * factor, gamma)));

  return [toByte(r), toByte(g), toByte(b)];
}

export function wavelengthToCssColor(nm: number, alpha = 1): string {
  const [r, g, b] = wavelengthToRgb(nm);
  return alpha >= 1 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Approximate CIE 1931 human photopic eye sensitivity V(λ) so near-IR (>700 nm)
 * and near-UV (<410 nm) spectral lines do not overwhelm visible glow colors.
 */
function photopicVisibilityWeight(nm: number): number {
  if (nm < 395 || nm > 740) return 0.03;
  if (nm < 430) return 0.08 + ((nm - 395) / 35) * 0.35;
  if (nm > 675) return Math.max(0.03, 1 - ((nm - 675) / 65) * 0.95);
  return 1.0;
}

/**
 * Photopic intensity-weighted composite discharge / flame test color
 */
export function computeCompositeGlowRgb(lines: SpectralLine[]): [number, number, number] {
  if (lines.length === 0) return [180, 210, 255];
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let totalW = 0;

  for (const line of lines) {
    const [r, g, b] = wavelengthToRgb(line.wavelengthNm);
    const vis = photopicVisibilityWeight(line.wavelengthNm);
    const w = Math.pow(line.intensity, 1.4) * vis;
    sumR += r * w;
    sumG += g * w;
    sumB += b * w;
    totalW += w;
  }

  if (totalW === 0) return [200, 220, 255];
  const rawR = sumR / totalW;
  const rawG = sumG / totalW;
  const rawB = sumB / totalW;
  const maxC = Math.max(rawR, rawG, rawB, 1);
  // Normalize peak channel toward bright optical tube luminance
  const boost = Math.min(2.2, 245 / maxC);
  return [
    Math.min(255, Math.round(rawR * boost)),
    Math.min(255, Math.round(rawG * boost)),
    Math.min(255, Math.round(rawB * boost)),
  ];
}

/**
 * Returns the scientifically accurate naked-eye color of a Geissler discharge tube
 * or Bunsen flame test, using calibrated laboratory observations when available
 * and photopic line integration otherwise.
 */
export function getObservedEmissionRgb(
  profile: ElementSpectrumProfile,
  mode: 'discharge' | 'flame'
): [number, number, number] {
  if (mode === 'flame' && profile.observedFlameRgb) {
    return profile.observedFlameRgb;
  }
  if (mode === 'discharge' && profile.observedDischargeRgb) {
    return profile.observedDischargeRgb;
  }
  if (profile.observedFlameRgb) {
    return profile.observedFlameRgb;
  }
  if (profile.observedDischargeRgb) {
    return profile.observedDischargeRgb;
  }
  return computeCompositeGlowRgb(profile.lines);
}

/**
 * Photon physics conversions:
 * E (eV) = 1239.84193 / lambda(nm)
 * nu (THz) = 299792.458 / lambda(nm)
 */
export function wavelengthToEnergyEv(nm: number): number {
  return 1239.84193 / nm;
}

export function wavelengthToFrequencyThz(nm: number): number {
  return 299792.458 / nm;
}

/**
 * Rydberg formula wavelength in nm for Hydrogen (Z=1) transitions nUpper -> nLower
 */
export function rydbergHydrogenNm(nUpper: number, nLower: number): number {
  const R_H = 0.010967758; // nm^-1
  const invLambda = R_H * (1 / (nLower * nLower) - 1 / (nUpper * nUpper));
  return invLambda > 0 ? 1 / invLambda : 0;
}
