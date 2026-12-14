export interface SpectralSpikeLine {
  wavelengthNm: number;
  intensity: number;
  label: string;
}

export type SlitWidthMode = 'narrow' | 'medium' | 'wide';

export interface WhiteLightSourceSpec {
  id: string;
  name: string;
  shortName: string;
  category: 'LED' | 'Screen' | 'Fluorescent' | 'Incandescent' | 'Halogen' | 'Sunlight';
  spectrumType:
    | 'Blue Pump + Phosphor'
    | 'RGB Subpixel Peaks (LCD/QLED)'
    | 'Discrete Lines + Phosphor'
    | 'Continuous Thermal Blackbody'
    | 'Continuous + Fraunhofer Absorption';
  wattage: string;
  cctKelvin: number;
  cctLabel: string;
  bulbGlowCss: string;
  technology: string;
  description: string;
  whatStudentsSee: string;
  physicsNotes: string;
  hasMercuryLines: boolean;
  emissionSpikes: SpectralSpikeLine[];
  getRawSpectrum: (nm: number) => number;
}

const FLUORESCENT_MERCURY_AND_PHOSPHOR_SPIKES: SpectralSpikeLine[] = [
  { wavelengthNm: 404.7, intensity: 0.42, label: 'Hg 405 nm (Violet)' },
  { wavelengthNm: 435.8, intensity: 0.94, label: 'Hg 436 nm (Blue)' },
  { wavelengthNm: 487.5, intensity: 0.46, label: 'Tb³⁺ 488 nm (Cyan)' },
  { wavelengthNm: 546.1, intensity: 1.0, label: 'Hg 546 nm (Green)' },
  { wavelengthNm: 577.8, intensity: 0.64, label: 'Hg 578 nm (Yellow)' },
  { wavelengthNm: 611.6, intensity: 0.88, label: 'Eu³⁺ 612 nm (Red-Orange)' },
];

function gaussian(x: number, center: number, sigma: number): number {
  const d = x - center;
  return Math.exp(-(d * d) / (2 * sigma * sigma));
}

function blackbodyPlanck(wavelengthNm: number, tempK: number): number {
  const lambdaM = wavelengthNm * 1e-9;
  const c1 = 3.74177e-16;
  const c2 = 0.014388;
  const val = c1 / (Math.pow(lambdaM, 5) * (Math.exp(c2 / (lambdaM * tempK)) - 1));
  const refAt700 = c1 / (Math.pow(700e-9, 5) * (Math.exp(c2 / (700e-9 * tempK)) - 1));
  return Math.max(0.03, Math.min(1.0, val / refAt700));
}

export const WHITE_LIGHT_SOURCES: WhiteLightSourceSpec[] = [
  {
    id: 'led-house',
    name: 'LED House Bulb',
    shortName: 'LED House',
    category: 'LED',
    spectrumType: 'Blue Pump + Phosphor',
    wattage: '9W',
    cctKelvin: 2700,
    cctLabel: '2700K Warm White',
    bulbGlowCss: '#FFE4B5',
    technology: 'Blue InGaN LED + Warm YAG/Nitride Phosphor',
    description: 'Standard domestic warm white LED A19 bulb used in table lamps and bedrooms.',
    whatStudentsSee:
      'A distinct bright blue strip near 452 nm, a dim cyan gap around 485 nm, and a broad yellow-orange-red band.',
    physicsNotes:
      'A blue LED chip (~452 nm) excites a heavy yellow-red phosphor coating so the overall light feels cozy and warm (2700 K).',
    hasMercuryLines: false,
    emissionSpikes: [{ wavelengthNm: 452, intensity: 0.78, label: 'InGaN Blue Pump (~452 nm)' }],
    getRawSpectrum: (nm: number) => {
      const bluePump = 0.78 * gaussian(nm, 452, 10);
      const phosphor = 0.92 * gaussian(nm, 608, 56) + 0.25 * gaussian(nm, 545, 34);
      const uvCutoff = nm < 415 ? gaussian(nm, 415, 11) : 1;
      return Math.max(0.01, Math.min(1.0, (bluePump + phosphor) * uvCutoff));
    },
  },
  {
    id: 'led-school',
    name: 'LED Ceiling School Lighting',
    shortName: 'LED School Ceiling',
    category: 'LED',
    spectrumType: 'Blue Pump + Phosphor',
    wattage: '40W',
    cctKelvin: 4100,
    cctLabel: '4100K Cool White',
    bulbGlowCss: '#F0F7FF',
    technology: 'SMD LED Troffer Panel Array',
    description: 'Recessed cool-white ceiling panel lighting installed in modern classrooms and offices.',
    whatStudentsSee:
      'A tall, intense blue band at 448 nm, a slight cyan notch near 480 nm, and a wide green-yellow-red band.',
    physicsNotes:
      'Higher color temperature (4100 K) uses a stronger unabsorbed blue LED peak (~448 nm) relative to the yellow phosphor band.',
    hasMercuryLines: false,
    emissionSpikes: [{ wavelengthNm: 448, intensity: 0.96, label: 'Blue Pump (~448 nm)' }],
    getRawSpectrum: (nm: number) => {
      const bluePump = 0.96 * gaussian(nm, 448, 9.5);
      const phosphor = 0.74 * gaussian(nm, 565, 58) + 0.18 * gaussian(nm, 625, 36);
      const uvCutoff = nm < 415 ? gaussian(nm, 415, 10) : 1;
      return Math.max(0.01, Math.min(1.0, (bluePump + phosphor) * uvCutoff));
    },
  },
  {
    id: 'led-cell',
    name: 'LED Cell Light',
    shortName: 'LED Cell Light',
    category: 'LED',
    spectrumType: 'Blue Pump + Phosphor',
    wattage: '3W',
    cctKelvin: 5600,
    cctLabel: '5600K Daylight Flash',
    bulbGlowCss: '#EEF6FF',
    technology: 'High-CRI Smartphone Flash LED',
    description: 'Compact high-brightness camera flash LED built into cell phones and pocket torches.',
    whatStudentsSee:
      'A very bright deep-blue peak near 446 nm, a clear dip in cyan (480 nm), and balanced green-to-red coverage.',
    physicsNotes:
      'Smartphone flashes emit intense 446 nm blue light to simulate 5600 K sunlight while using dual green/red phosphors for camera skin tones.',
    hasMercuryLines: false,
    emissionSpikes: [{ wavelengthNm: 446, intensity: 1.0, label: 'Deep Blue Pump (~446 nm)' }],
    getRawSpectrum: (nm: number) => {
      const bluePump = 1.0 * gaussian(nm, 446, 9);
      const phosphor = 0.68 * gaussian(nm, 555, 54) + 0.28 * gaussian(nm, 620, 38);
      const uvCutoff = nm < 412 ? gaussian(nm, 412, 10) : 1;
      return Math.max(0.01, Math.min(1.0, (bluePump + phosphor) * uvCutoff));
    },
  },
  {
    id: 'led-stick-18w',
    name: 'LED Stick Light 18W',
    shortName: 'LED Stick 18W',
    category: 'LED',
    spectrumType: 'Blue Pump + Phosphor',
    wattage: '18W',
    cctKelvin: 4000,
    cctLabel: '4000K Neutral White',
    bulbGlowCss: '#F8FAFF',
    technology: 'Linear T8 LED Retrofit Tube',
    description: '18W linear LED tube commonly mounted in shop fixtures, hoods, and lab benches.',
    whatStudentsSee:
      'Sharp blue pump band at 450 nm followed by a smooth neutral green-yellow-red phosphor continuum.',
    physicsNotes:
      'Unlike old mercury fluorescent tubes, an 18W LED stick shows NO discrete green/yellow mercury emission spikes—only the blue pump and broad phosphor curve.',
    hasMercuryLines: false,
    emissionSpikes: [{ wavelengthNm: 450, intensity: 0.88, label: 'Blue Pump (~450 nm)' }],
    getRawSpectrum: (nm: number) => {
      const bluePump = 0.88 * gaussian(nm, 450, 9.5);
      const phosphor = 0.72 * gaussian(nm, 576, 56);
      const uvCutoff = nm < 415 ? gaussian(nm, 415, 11) : 1;
      return Math.max(0.01, Math.min(1.0, (bluePump + phosphor) * uvCutoff));
    },
  },
  {
    id: 'incandescent-100w',
    name: 'Incandescent Spot Light 100W',
    shortName: 'Incandescent 100W',
    category: 'Incandescent',
    spectrumType: 'Continuous Thermal Blackbody',
    wattage: '100W',
    cctKelvin: 2850,
    cctLabel: '2850K Warm Thermal',
    bulbGlowCss: '#FFD494',
    technology: '2850 K Glowing Tungsten Filament',
    description: 'Traditional 100W reflector spotlight heated by electric current until incandescent.',
    whatStudentsSee:
      'A completely unbroken, smooth rainbow from dim violet through bright yellow, orange, and intense deep red—with zero gaps or spikes.',
    physicsNotes:
      'Thermal blackbody radiation emits every visible wavelength continuously, skewed heavily toward long orange/red wavelengths (most output is infrared heat!).',
    hasMercuryLines: false,
    emissionSpikes: [],
    getRawSpectrum: (nm: number) => blackbodyPlanck(nm, 2850),
  },
  {
    id: 'computer-screen-white',
    name: 'Computer Screen (White Screen)',
    shortName: 'Computer Screen',
    category: 'Screen',
    spectrumType: 'RGB Subpixel Peaks (LCD/QLED)',
    wattage: '35W',
    cctKelvin: 6500,
    cctLabel: '6500K sRGB White',
    bulbGlowCss: '#F5F9FF',
    technology: 'White-LED Backlight + RGB LCD Color Filters',
    description: 'Desktop computer monitor displaying a solid white screen (#FFFFFF) at full brightness.',
    whatStudentsSee:
      'Three distinct color regions—a sharp Blue band (450 nm), a broad Green hump (535 nm), and a Red band (618 nm)—with noticeable dark dips in cyan and yellow!',
    physicsNotes:
      'Monitors create white by turning on Red, Green, and Blue subpixels simultaneously. The LCD color filters carve three separate R-G-B bands out of the LED backlight.',
    hasMercuryLines: false,
    emissionSpikes: [
      { wavelengthNm: 450, intensity: 0.98, label: 'Blue Subpixel (~450 nm)' },
      { wavelengthNm: 536, intensity: 0.82, label: 'Green Subpixel (~536 nm)' },
      { wavelengthNm: 618, intensity: 0.86, label: 'Red Subpixel (~618 nm)' },
    ],
    getRawSpectrum: (nm: number) => {
      const blueSub = 0.98 * gaussian(nm, 450, 10.5);
      const greenSub = 0.82 * gaussian(nm, 536, 20);
      const redSub = 0.86 * gaussian(nm, 618, 18);
      const redTail = 0.22 * gaussian(nm, 650, 16);
      const uvCutoff = nm < 415 ? gaussian(nm, 415, 10) : 1;
      return Math.max(0.01, Math.min(1.0, (blueSub + greenSub + redSub + redTail) * uvCutoff));
    },
  },
  {
    id: 'tv-led-screen-white',
    name: 'TV LED Screen (White)',
    shortName: 'TV LED Screen',
    category: 'Screen',
    spectrumType: 'RGB Subpixel Peaks (LCD/QLED)',
    wattage: '95W',
    cctKelvin: 6800,
    cctLabel: '6800K Wide-Gamut QLED',
    bulbGlowCss: '#F2F8FF',
    technology: 'Blue LED + Quantum-Dot (QLED) RGB Narrow Emitters',
    description: 'Modern wide-gamut LED/QLED flat-screen television displaying an all-white test screen.',
    whatStudentsSee:
      'Three very narrow, vivid Blue (448 nm), Green (528 nm), and deep Red (632 nm) stripes separated by deep dark gaps in cyan and yellow!',
    physicsNotes:
      'LED TVs use narrow quantum-dot or KSF phosphors so Red, Green, and Blue barely overlap. Narrower RGB peaks produce richer TV colors while still looking pure white.',
    hasMercuryLines: false,
    emissionSpikes: [
      { wavelengthNm: 448, intensity: 1.0, label: 'Blue LED (~448 nm)' },
      { wavelengthNm: 528, intensity: 0.88, label: 'QLED Green (~528 nm)' },
      { wavelengthNm: 632, intensity: 0.94, label: 'QLED Red (~632 nm)' },
    ],
    getRawSpectrum: (nm: number) => {
      const bluePeak = 1.0 * gaussian(nm, 448, 8.5);
      const greenPeak = 0.88 * gaussian(nm, 528, 12.5);
      const redPeak = 0.94 * gaussian(nm, 632, 9.5);
      const uvCutoff = nm < 415 ? gaussian(nm, 415, 9) : 1;
      return Math.max(0.01, Math.min(1.0, (bluePeak + greenPeak + redPeak) * uvCutoff));
    },
  },
  {
    id: 'sunlight-solar',
    name: 'Sunlight / Solar Spectrum',
    shortName: 'Sunlight',
    category: 'Sunlight',
    spectrumType: 'Continuous + Fraunhofer Absorption',
    wattage: 'Natural',
    cctKelvin: 5778,
    cctLabel: '5778K Solar Photosphere',
    bulbGlowCss: '#FFFBEB',
    technology: '5778K Blackbody Photosphere + Fraunhofer Absorption',
    description: 'Direct sunlight viewed through a spectroscope revealing famous dark Fraunhofer absorption lines.',
    whatStudentsSee:
      'A dazzling continuous rainbow crossed by sharp dark vertical lines (Fraunhofer lines)—especially the Sodium D doublet at 589 nm and Hydrogen Balmer lines!',
    physicsNotes:
      'Sunlight is a 5778K thermal blackbody from the Sun’s photosphere. Cooler solar atmosphere gases absorb exact discrete wavelengths, creating dark absorption lines.',
    hasMercuryLines: false,
    emissionSpikes: [
      { wavelengthNm: 434.0, intensity: 0.72, label: 'H-delta 434 nm' },
      { wavelengthNm: 486.1, intensity: 0.68, label: 'H-beta 486 nm' },
      { wavelengthNm: 518.4, intensity: 0.76, label: 'Mg b 518 nm' },
      { wavelengthNm: 589.0, intensity: 0.54, label: 'Sodium D 589 nm' },
      { wavelengthNm: 656.3, intensity: 0.62, label: 'H-alpha 656 nm' },
    ],
    getRawSpectrum: (nm: number) => {
      const solarPlanck = blackbodyPlanck(nm, 5778);
      // Fraunhofer absorption dips (dark lines)
      const fraunhoferDips =
        (1 - 0.48 * gaussian(nm, 434.0, 1.2)) *
        (1 - 0.52 * gaussian(nm, 486.1, 1.3)) *
        (1 - 0.45 * gaussian(nm, 518.4, 1.4)) *
        (1 - 0.65 * gaussian(nm, 589.0, 1.1)) *
        (1 - 0.58 * gaussian(nm, 656.3, 1.3));
      return Math.max(0.02, Math.min(1.0, solarPlanck * fraunhoferDips));
    },
  },
  {
    id: 'halogen-bulb',
    name: 'Halogen Bulb',
    shortName: 'Halogen Bulb',
    category: 'Halogen',
    spectrumType: 'Continuous Thermal Blackbody',
    wattage: '50W',
    cctKelvin: 3150,
    cctLabel: '3150K Quartz Halogen',
    bulbGlowCss: '#FFE9C2',
    technology: '3150 K Quartz-Halogen Filament',
    description: 'High-temperature tungsten filament sealed inside a quartz capsule with halogen gas.',
    whatStudentsSee:
      'A smooth, continuous unbroken rainbow like incandescent light, but noticeably brighter in blue and green.',
    physicsNotes:
      'The halogen regenerative cycle lets the filament burn ~300 K hotter (3150 K), shifting Wien’s blackbody curve toward shorter blue/green wavelengths.',
    hasMercuryLines: false,
    emissionSpikes: [],
    getRawSpectrum: (nm: number) => blackbodyPlanck(nm, 3150),
  },
  {
    id: 'fluorescent-ceiling',
    name: 'Fluorescent Ceiling Light',
    shortName: 'Fluorescent Ceiling',
    category: 'Fluorescent',
    spectrumType: 'Discrete Lines + Phosphor',
    wattage: '32W',
    cctKelvin: 4100,
    cctLabel: '4100K Tri-Phosphor Hg',
    bulbGlowCss: '#EBF8FF',
    technology: 'Low-Pressure Mercury Vapor + Tri-Phosphor',
    description: 'Classic school/office 4-ft T8 fluorescent ceiling light fixture.',
    whatStudentsSee:
      'Bright separate color bars! Razor-sharp violet (405), blue (436), cyan (488), intense green (546), yellow (578), and red-orange (612 nm) separated by dark gaps.',
    physicsNotes:
      'Excited Mercury atoms emit UV photons that strike rare-earth phosphors AND direct visible Hg lines (436, 546, 578 nm) pass straight through the glass.',
    hasMercuryLines: true,
    emissionSpikes: FLUORESCENT_MERCURY_AND_PHOSPHOR_SPIKES,
    getRawSpectrum: (nm: number) => {
      const faintBg = 0.09 * gaussian(nm, 545, 95);
      let lines = 0;
      for (const s of FLUORESCENT_MERCURY_AND_PHOSPHOR_SPIKES) {
        const sigma = s.wavelengthNm > 600 || Math.abs(s.wavelengthNm - 487.5) < 2 ? 4.5 : 2.1;
        lines += s.intensity * gaussian(nm, s.wavelengthNm, sigma);
      }
      return Math.max(0.01, Math.min(1.0, faintBg + lines));
    },
  },
  {
    id: 'fluorescent-swirly',
    name: 'Fluorescent Swirly Light Bulb',
    shortName: 'Fluorescent Swirly',
    category: 'Fluorescent',
    spectrumType: 'Discrete Lines + Phosphor',
    wattage: '23W',
    cctKelvin: 2700,
    cctLabel: '2700K Warm Spiral CFL',
    bulbGlowCss: '#FFE5B8',
    technology: 'Compact Spiral Mercury Discharge + Eu³⁺ Phosphor',
    description: 'Coiled Compact Fluorescent Lamp (CFL) bulb screwed into standard household sockets.',
    whatStudentsSee:
      'Even though it looks "warm white" to the naked eye, the spectroscope reveals separate sharp blue, green, yellow, and strong red-orange bars!',
    physicsNotes:
      'Classic classroom surprise: CFLs fake warm incandescent color using intense 546 nm green + 612 nm Europium red spikes plus 436 nm mercury blue.',
    hasMercuryLines: true,
    emissionSpikes: FLUORESCENT_MERCURY_AND_PHOSPHOR_SPIKES,
    getRawSpectrum: (nm: number) => {
      const warmPhosphorBg = 0.14 * gaussian(nm, 595, 70);
      let lines = 0;
      for (const s of FLUORESCENT_MERCURY_AND_PHOSPHOR_SPIKES) {
        const boost = s.wavelengthNm > 600 ? 1.05 : s.wavelengthNm < 450 ? 0.85 : 1.0;
        const sigma = s.wavelengthNm > 600 || Math.abs(s.wavelengthNm - 487.5) < 2 ? 4.2 : 2.0;
        lines += s.intensity * boost * gaussian(nm, s.wavelengthNm, sigma);
      }
      return Math.max(0.01, Math.min(1.0, warmPhosphorBg + lines));
    },
  },
  {
    id: 'fluorescent-drop',
    name: 'Fluorescent Garage Shop Drop Light',
    shortName: 'Shop Drop Light',
    category: 'Fluorescent',
    spectrumType: 'Discrete Lines + Phosphor',
    wattage: '40W',
    cctKelvin: 3500,
    cctLabel: '3500K Shop Halophosphate',
    bulbGlowCss: '#FFF1D6',
    technology: 'Protected Cage Shop Tube (Hg + Halophosphate)',
    description: 'Rugged hanging garage work light with protective metal wire cage and fluorescent tube.',
    whatStudentsSee:
      'Strong sharp mercury lines (405, 436, 546, 578 nm) glowing brightly ON TOP of a broad continuous green-yellow-orange phosphor glow.',
    physicsNotes:
      'Older halophosphate shop lamps emit a broader continuous yellow-green band than tri-phosphor CFLs, with mercury emission lines rising high above it.',
    hasMercuryLines: true,
    emissionSpikes: FLUORESCENT_MERCURY_AND_PHOSPHOR_SPIKES.slice(0, 5),
    getRawSpectrum: (nm: number) => {
      const halophosphate = 0.36 * gaussian(nm, 575, 68) + 0.14 * gaussian(nm, 480, 40);
      let lines = 0;
      for (const s of FLUORESCENT_MERCURY_AND_PHOSPHOR_SPIKES.slice(0, 5)) {
        lines += s.intensity * 0.88 * gaussian(nm, s.wavelengthNm, 2.3);
      }
      return Math.max(0.01, Math.min(1.0, halophosphate + lines));
    },
  },
];

/**
 * Simulates real entrance slit diffraction broadening:
 * - Narrow slit (1 nm): sharp atomic Mercury emission lines cleanly resolved.
 * - Medium slit (6 nm): realistic student hand-held spectroscope view.
 * - Wide slit (14 nm): broad overlapping bands that blur nearby lines together.
 */
export function evaluateSlitSpectrum(
  source: WhiteLightSourceSpec,
  nm: number,
  slitWidth: SlitWidthMode
): number {
  if (slitWidth === 'narrow') {
    return source.getRawSpectrum(nm);
  }
  const halfSpan = slitWidth === 'medium' ? 5 : 14;
  const step = slitWidth === 'medium' ? 1.5 : 2.5;
  let sum = 0;
  let weight = 0;
  for (let d = -halfSpan; d <= halfSpan; d += step) {
    const sampleNm = nm + d;
    if (sampleNm < 360 || sampleNm > 780) continue;
    const w = 1 - Math.abs(d) / (halfSpan + step);
    sum += source.getRawSpectrum(sampleNm) * w;
    weight += w;
  }
  return weight > 0 ? Math.min(1.0, sum / weight) : source.getRawSpectrum(nm);
}
