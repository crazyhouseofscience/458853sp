import {
  CategoryMeta,
  ElementCategory,
  GroupInfo,
  PeriodInfo,
  SuperGroup,
  TrendPropertyKey,
} from '../types/chemistry';

export const SUPER_GROUP_META: Record<
  SuperGroup,
  { id: SuperGroup; label: string; description: string }
> = {
  metals: {
    id: 'metals',
    label: 'Metals',
    description:
      'Electropositive elements with delocalized metallic bonding, high electrical/thermal conductivity, malleability, and positive oxidation states.',
  },
  metalloids: {
    id: 'metalloids',
    label: 'Metalloids',
    description:
      'Semiconducting elements along the diagonal dividing line between metals and nonmetals.',
  },
  nonmetals: {
    id: 'nonmetals',
    label: 'Nonmetals',
    description:
      'Electronegative elements (Other Nonmetals, Halogens, Noble Gases) that gain or share electrons in covalent or ionic bonds.',
  },
};

export const CATEGORY_META: Record<ElementCategory, CategoryMeta> = {
  'alkali-metal': {
    id: 'alkali-metal',
    superGroup: 'metals',
    label: 'Alkali Metals',
    shortCode: 'AM',
    description:
      'Soft, highly reactive s-block metals with 1 valence electron that readily form +1 cations.',
    tileClasses:
      'bg-rose-50/90 dark:bg-rose-950/45 border-rose-200 dark:border-rose-800/70 text-rose-950 dark:text-rose-100 hover:border-rose-400 dark:hover:border-rose-500',
    swatchClasses: 'bg-rose-500/20 border-rose-400 text-rose-700 dark:text-rose-300',
  },
  'alkaline-earth': {
    id: 'alkaline-earth',
    superGroup: 'metals',
    label: 'Alkaline Earth Metals',
    shortCode: 'AE',
    description:
      'Reactive divalent metals with 2 valence s-electrons, forming +2 ions and basic oxides.',
    tileClasses:
      'bg-amber-50/90 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/70 text-amber-950 dark:text-amber-100 hover:border-amber-400 dark:hover:border-amber-500',
    swatchClasses: 'bg-amber-500/20 border-amber-400 text-amber-700 dark:text-amber-300',
  },
  lanthanide: {
    id: 'lanthanide',
    superGroup: 'metals',
    label: 'Lanthanides',
    shortCode: 'LN',
    description:
      '4f inner transition metals exhibiting the lanthanide contraction and strong magnetic/optical traits.',
    tileClasses:
      'bg-cyan-50/85 dark:bg-cyan-950/40 border-cyan-200 dark:border-cyan-800/70 text-cyan-950 dark:text-cyan-100 hover:border-cyan-400 dark:hover:border-cyan-500',
    swatchClasses: 'bg-cyan-500/20 border-cyan-400 text-cyan-700 dark:text-cyan-300',
  },
  actinide: {
    id: 'actinide',
    superGroup: 'metals',
    label: 'Actinides',
    shortCode: 'AC',
    description:
      '5f radioactive inner transition metals with rich oxidation chemistry and nuclear applications.',
    tileClasses:
      'bg-orange-50/85 dark:bg-orange-950/40 border-orange-200 dark:border-orange-800/70 text-orange-950 dark:text-orange-100 hover:border-orange-400 dark:hover:border-orange-500',
    swatchClasses: 'bg-orange-500/20 border-orange-400 text-orange-700 dark:text-orange-300',
  },
  'transition-metal': {
    id: 'transition-metal',
    superGroup: 'metals',
    label: 'Transition Metals',
    shortCode: 'TM',
    description:
      'd-block metals featuring variable oxidation states, colored compounds, and catalytic activity.',
    tileClasses:
      'bg-sky-50/85 dark:bg-sky-950/40 border-sky-200 dark:border-sky-800/70 text-sky-950 dark:text-sky-100 hover:border-sky-400 dark:hover:border-sky-500',
    swatchClasses: 'bg-sky-500/20 border-sky-400 text-sky-700 dark:text-sky-300',
  },
  'post-transition': {
    id: 'post-transition',
    superGroup: 'metals',
    label: 'Post-Transition Metals',
    shortCode: 'PT',
    description:
      'p-block metals with softer structures, lower melting points, and covalent tendencies.',
    tileClasses:
      'bg-teal-50/85 dark:bg-teal-950/40 border-teal-200 dark:border-teal-800/70 text-teal-950 dark:text-teal-100 hover:border-teal-400 dark:hover:border-teal-500',
    swatchClasses: 'bg-teal-500/20 border-teal-400 text-teal-700 dark:text-teal-300',
  },
  metalloid: {
    id: 'metalloid',
    superGroup: 'metalloids',
    label: 'Metalloids',
    shortCode: 'MD',
    description:
      'Semiconducting elements along the metal-nonmetal staircase with intermediate properties.',
    tileClasses:
      'bg-emerald-50/85 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/70 text-emerald-950 dark:text-emerald-100 hover:border-emerald-400 dark:hover:border-emerald-500',
    swatchClasses: 'bg-emerald-500/20 border-emerald-400 text-emerald-700 dark:text-emerald-300',
  },
  nonmetal: {
    id: 'nonmetal',
    superGroup: 'nonmetals',
    label: 'Other Nonmetals',
    shortCode: 'NM',
    description:
      'Reactive nonmetals (H, C, N, O, P, S, Se) forming covalent molecules, organic scaffolds, and oxyanions.',
    tileClasses:
      'bg-indigo-50/85 dark:bg-indigo-950/45 border-indigo-200 dark:border-indigo-800/70 text-indigo-950 dark:text-indigo-100 hover:border-indigo-400 dark:hover:border-indigo-500',
    swatchClasses: 'bg-indigo-500/20 border-indigo-400 text-indigo-700 dark:text-indigo-300',
  },
  halogen: {
    id: 'halogen',
    superGroup: 'nonmetals',
    label: 'Halogens',
    shortCode: 'HL',
    description:
      'Group 17 salt-forming nonmetals with ns² np⁵ valence shells, peak electron affinities, and -1 halide anions.',
    tileClasses:
      'bg-fuchsia-50/85 dark:bg-fuchsia-950/40 border-fuchsia-200 dark:border-fuchsia-800/70 text-fuchsia-950 dark:text-fuchsia-100 hover:border-fuchsia-400 dark:hover:border-fuchsia-500',
    swatchClasses: 'bg-fuchsia-500/20 border-fuchsia-400 text-fuchsia-700 dark:text-fuchsia-300',
  },
  'noble-gas': {
    id: 'noble-gas',
    superGroup: 'nonmetals',
    label: 'Noble Gases',
    shortCode: 'NG',
    description:
      'Closed-shell monatomic gases with extremely high ionization energies and minimal reactivity.',
    tileClasses:
      'bg-violet-50/85 dark:bg-violet-950/45 border-violet-200 dark:border-violet-800/70 text-violet-950 dark:text-violet-100 hover:border-violet-400 dark:hover:border-violet-500',
    swatchClasses: 'bg-violet-500/20 border-violet-400 text-violet-700 dark:text-violet-300',
  },
};

export const GROUPS_INFO: GroupInfo[] = [
  {
    id: 'metals',
    numberLabel: 'Broad Class · 91 Elements',
    name: 'Metals',
    familyName: 'Metals (All Metallic Elements)',
    valenceConfig: '1–3 outer s/p electrons or partially filled d/f shells',
    typicalOxidation: '+1, +2, +3, +4 (cations)',
    reactivity:
      'Lose valence electrons to form cations; reactivity is highest on the bottom-left (Cs, Fr) and lowest among noble transition metals (Au, Pt, Ir).',
    physicalProperties:
      'Lustrous, malleable, ductile, high electrical and thermal conductivity; all are solids at STP except Mercury (Hg).',
    verticalTrend:
      'Metallic character increases down every column and from right to left across every period as ionization energy drops.',
    applications: [
      'Structural alloys & steelmaking',
      'Electrical wiring & electronics',
      'Catalysts & battery electrodes',
      'Aerospace & medical implants',
    ],
    description:
      'Encompasses Alkali Metals, Alkaline Earth Metals, Transition Metals, Post-Transition Metals, Lanthanides, and Actinides—united by delocalized electron-sea bonding.',
  },
  {
    id: 'nonmetals',
    numberLabel: 'Broad Class · 20 Elements',
    name: 'Nonmetals',
    familyName: 'Nonmetals (All Nonmetallic Elements)',
    valenceConfig: '4–8 valence electrons (ns² np²–⁶, plus H 1s¹)',
    typicalOxidation: '-1, -2, -3, 0 (and positive states with O/F)',
    reactivity:
      'Gain or share electrons to complete valence octets; reactivity peaks at Fluorine and Oxygen and drops to near zero in Noble Gases.',
    physicalProperties:
      'Poor electrical/thermal conductors; exist as gases (H₂, N₂, O₂, F₂, Cl₂, Noble Gases), a liquid (Br₂), or brittle covalent solids (C, P, S, Se, I₂).',
    verticalTrend:
      'Nonmetallic character increases upward and to the right toward Fluorine as atomic radius shrinks and electronegativity rises.',
    applications: [
      'Organic molecules & biomolecules (C, H, N, O, P, S)',
      'Industrial acids, fertilizers & polymers',
      'Disinfection & halogen chemistry',
      'Inert shielding & lighting gases',
    ],
    description:
      'Includes Other Nonmetals, Halogens, and Noble Gases—characterized by high ionization energies, high electronegativity, and directional covalent or anionic bonding.',
  },
  {
    id: 'metalloids',
    numberLabel: 'Diagonal Staircase · 6 Elements',
    name: 'Metalloids',
    familyName: 'Metalloids (Semimetals)',
    valenceConfig: 'ns² np¹–⁴ along the p-block boundary',
    typicalOxidation: '-4 to +6 depending on partner',
    reactivity:
      'Amphoteric oxides and intermediate ionization energies allow bonding with both metals and nonmetals.',
    physicalProperties:
      'Metallic luster combined with brittle covalent solids and temperature-dependent semiconductivity.',
    verticalTrend:
      'Follows the diagonal staircase from Boron down-right through Silicon, Germanium, Arsenic, Antimony, and Tellurium.',
    applications: [
      'Silicon & Germanium microchips',
      'Borosilicate glassware',
      'III-V optoelectronic dopants (As, Sb)',
      'Thermoelectric & solar modules (Te)',
    ],
    description:
      'Bridge the boundary between metals and nonmetals, providing the tunable electrical bandgaps that make modern semiconductor electronics possible.',
  },
  {
    id: 'halogens',
    numberLabel: 'Group 17 · Salt Formers',
    name: 'Halogens',
    familyName: 'Halogens (Group 17 Reactive Nonmetals)',
    valenceConfig: 'ns² np⁵',
    typicalOxidation: '-1 (Cl, Br, I also +1, +3, +5, +7)',
    reactivity:
      'Most reactive nonmetals; readily accept 1 electron to form halide salts (X⁻). Oxidizing strength peaks at Fluorine.',
    physicalProperties:
      'Only family spanning all three STP phases: gases (F₂, Cl₂), liquid (Br₂), and solids (I₂, At).',
    verticalTrend:
      'Electronegativity drops and atomic radius/boiling point rise down the column; Chlorine holds the peak electron affinity (349 kJ/mol).',
    applications: [
      'Water purification & PVC (Cl)',
      'Fluoropolymers & dental care (F)',
      'Organic synthesis & flame retardants (Br)',
      'Antiseptics & thyroid nutrition (I)',
    ],
    description:
      'Sitting one electron short of a noble-gas octet, Halogens exhibit the strongest electron affinities and highest nonmetal reactivity on the periodic table.',
  },
  {
    id: 'other-nonmetals',
    numberLabel: 'H, C, N, O, P, S, Se',
    name: 'Other Nonmetals',
    familyName: 'Reactive Nonmetals (C, N, O, P, S, Se, H)',
    valenceConfig: '1s¹ or ns² np²–⁴',
    typicalOxidation: '-4 to +6 (varies by group)',
    reactivity:
      'Form strong covalent networks, multiple bonds (C=C, N≡N, O=O), and vital biological anions like phosphates and sulfates.',
    physicalProperties:
      'Electrical insulators (except graphite); span colorless gases (H₂, N₂, O₂) and colorful molecular solids (C, P, S, Se).',
    verticalTrend:
      'Period 2 members (C, N, O) excel at π-bonding, while Period 3+ members (P, S, Se) readily expand octets into +5/+6 states.',
    applications: [
      'Backbone of all organic life (CHNOPS)',
      'Steelmaking & medical oxygen',
      'Sulfuric acid & fertilizers',
      'Photoconductors & polymers',
    ],
    description:
      'The core nonmetallic elements outside the Halogens and Noble Gases—driving Earth’s atmosphere, oceans, geochemistry, and biochemistry.',
  },
  {
    id: 1,
    numberLabel: 'Group 1 (IA)',
    name: 'Group 1',
    familyName: 'Alkali Metals (and Hydrogen)',
    valenceConfig: 'ns¹',
    typicalOxidation: '+1 (H also exhibits -1)',
    reactivity: 'Extremely high for metals; increases down the group as ionization energy drops.',
    physicalProperties: 'Low density, soft enough to cut with a knife, silvery luster, low melting points.',
    verticalTrend: 'Atomic radius increases and first ionization energy decreases sharply down the column, making Rb and Cs violently reactive with water.',
    applications: ['Lithium-ion batteries', 'Sodium vapor lamps & table salt', 'Potassium fertilizers', 'Cesium atomic clocks'],
    description: 'Except for nonmetallic Hydrogen, Group 1 elements are soft metals eager to lose their single outer s-electron to achieve a noble-gas core.',
  },
  {
    id: 2,
    numberLabel: 'Group 2 (IIA)',
    name: 'Group 2',
    familyName: 'Alkaline Earth Metals',
    valenceConfig: 'ns²',
    typicalOxidation: '+2',
    reactivity: 'High reactivity, though less vigorous than Group 1 due to higher ionization energy.',
    physicalProperties: 'Harder, denser, and higher melting than alkali metals; silvery-white appearance.',
    verticalTrend: 'Reactivity with water and atomic radius increase down the group (Be does not react with steam; Ba reacts rapidly with cold water).',
    applications: ['Magnesium aerospace alloys', 'Calcium in bone & cement', 'Barium medical imaging', 'Strontium pyrotechnics'],
    description: 'Forming +2 cations in ionic compounds, Group 2 metals produce alkaline hydroxides and play structural roles in biology and geology.',
  },
  {
    id: 3,
    numberLabel: 'Group 3 (IIIB)',
    name: 'Group 3',
    familyName: 'Scandium Group',
    valenceConfig: '(n-1)d¹ ns²',
    typicalOxidation: '+3',
    reactivity: 'Moderately reactive electropositive metals; tarnish readily in air.',
    physicalProperties: 'Silvery metals with relatively high melting points.',
    verticalTrend: 'Atomic size jumps from Sc to Y, while Lu/Lr sit at the end of the f-block contraction.',
    applications: ['Scandium-aluminum bike frames', 'Yttrium LED phosphors & superconductors', 'Lutetium PET scan detectors'],
    description: 'Marks the start of the d-block transition series and houses the 4f Lanthanide and 5f Actinide series in periods 6 and 7.',
  },
  {
    id: 4,
    numberLabel: 'Group 4 (IVB)',
    name: 'Group 4',
    familyName: 'Titanium Group',
    valenceConfig: '(n-1)d² ns²',
    typicalOxidation: '+4 (also +2, +3)',
    reactivity: 'Corrosion-resistant at room temperature due to tenacious passive oxide films.',
    physicalProperties: 'High-strength, high-melting refractory metals.',
    verticalTrend: 'Zr and Hf have nearly identical atomic radii (~155 pm) because of the lanthanide contraction.',
    applications: ['Titanium medical implants & jet engines', 'Zirconium nuclear fuel cladding', 'Hafnium microprocessor gate dielectrics'],
    description: 'Refractory transition metals prized for extreme strength-to-weight ratios, corrosion immunity, and high-temperature stability.',
  },
  {
    id: 5,
    numberLabel: 'Group 5 (VB)',
    name: 'Group 5',
    familyName: 'Vanadium Group',
    valenceConfig: '(n-1)d³ ns²',
    typicalOxidation: '+5 (also +2, +3, +4)',
    reactivity: 'Resistant to acids at room temperature; form colorful aqueous oxidation states.',
    physicalProperties: 'Hard, ductile, refractory transition metals with high melting points.',
    verticalTrend: 'Higher oxidation states (+5) become increasingly stable going down from Vanadium to Tantalum.',
    applications: ['Vanadium steel alloys', 'Niobium MRI superconducting magnets', 'Tantalum surgical tools & capacitors'],
    description: 'Renowned for vibrant redox chemistry in vanadium and unmatched superconducting and acid-resistant alloys in niobium and tantalum.',
  },
  {
    id: 6,
    numberLabel: 'Group 6 (VIB)',
    name: 'Group 6',
    familyName: 'Chromium Group',
    valenceConfig: '(n-1)d⁵ ns¹ / (n-1)d⁴ ns²',
    typicalOxidation: '+6, +3 (also +2, +4)',
    reactivity: 'Passivated by thin oxide layers; tungsten resists nearly all mineral acids.',
    physicalProperties: 'Extremely hard metals; tungsten possesses the highest melting point of any metallic element (3695 K).',
    verticalTrend: 'Cr favors +3 and +6 (strong oxidant), whereas Mo and W strongly stabilize the +6 state.',
    applications: ['Chromium stainless steel & plating', 'Molybdenum biological nitrogenase enzymes', 'Tungsten filaments & carbide tooling'],
    description: 'Features anomalous s/d half-filled shell stability in Cr and Mo, delivering peak hardness and refractory endurance.',
  },
  {
    id: 7,
    numberLabel: 'Group 7 (VIIB)',
    name: 'Group 7',
    familyName: 'Manganese Group',
    valenceConfig: '(n-1)d⁵ ns²',
    typicalOxidation: '+2, +4, +7',
    reactivity: 'Manganese is fairly reactive; technetium and rhenium are much less reactive.',
    physicalProperties: 'Hard brittle metals; Tc is the lightest element with no stable isotopes.',
    verticalTrend: 'The maximum +7 state (permanganate vs perrhenate) becomes less strongly oxidizing down the group.',
    applications: ['Manganese steel toughening', 'Technetium-99m medical diagnostics', 'Rhenium jet turbine superalloys'],
    description: 'Exhibits the widest practical span of oxidation states among early transition metals, reaching +7 using all valence s and d electrons.',
  },
  {
    id: 8,
    numberLabel: 'Group 8 (VIIIB)',
    name: 'Group 8',
    familyName: 'Iron Group',
    valenceConfig: '(n-1)d⁶ ns²',
    typicalOxidation: '+2, +3 (Ru, Os reach +8)',
    reactivity: 'Iron rusts in moist air; ruthenium and osmium are noble platinum-group metals.',
    physicalProperties: 'Dense, high-melting metals; Osmium is the densest naturally occurring element (22.59 g/cm³).',
    verticalTrend: 'Transition from reactive ferromagnetic Iron to ultra-dense, oxidation-resistant Ru and Os capable of +8 oxides.',
    applications: ['Iron & steel infrastructure', 'Hemoglobin oxygen transport', 'Ruthenium OLEDs & catalysts', 'Osmium fountain pen tips'],
    description: 'Anchors industrial metallurgy via iron while transitioning downward into dense platinum-group catalysts.',
  },
  {
    id: 9,
    numberLabel: 'Group 9 (VIIIB)',
    name: 'Group 9',
    familyName: 'Cobalt Group',
    valenceConfig: '(n-1)d⁷ ns²',
    typicalOxidation: '+2, +3 (Ir up to +6)',
    reactivity: 'Cobalt reacts slowly with dilute acids; rhodium and iridium resist corrosion even in aqua regia.',
    physicalProperties: 'Lustrous, hard metals; cobalt is strongly ferromagnetic.',
    verticalTrend: 'Resistance to oxidation and preference for higher coordination/oxidation complexes grow sharply down to Iridium.',
    applications: ['Cobalt EV battery cathodes & vitamin B12', 'Rhodium automotive catalytic converters', 'Iridium spark plugs & crucibles'],
    description: 'Essential in energy storage, catalysis, and extreme-temperature materials due to rich d-electron coordination chemistry.',
  },
  {
    id: 10,
    numberLabel: 'Group 10 (VIIIB)',
    name: 'Group 10',
    familyName: 'Nickel Group',
    valenceConfig: '(n-1)d⁸ ns² / d⁹ s¹ / d¹⁰',
    typicalOxidation: '+2, +4',
    reactivity: 'Nickel resists atmospheric corrosion; palladium and platinum are classic noble catalysts.',
    physicalProperties: 'Ductile, silvery-white metals with high catalytic surface activity for hydrogen.',
    verticalTrend: 'Ionization energy and nobility increase significantly from Ni to Pt, with +4 becoming common for Pt.',
    applications: ['Nickel stainless alloys & coins', 'Palladium hydrogen purification', 'Platinum catalytic converters & chemotherapy'],
    description: 'Master catalysts of modern organic synthesis and emissions control, featuring closely spaced d and s energy levels.',
  },
  {
    id: 11,
    numberLabel: 'Group 11 (IB)',
    name: 'Group 11',
    familyName: 'Coinage Metals',
    valenceConfig: '(n-1)d¹⁰ ns¹',
    typicalOxidation: '+1, +2, +3',
    reactivity: 'Low reactivity; gold is virtually immune to oxygen and single acids.',
    physicalProperties: 'Highest electrical and thermal conductivities of all elements; exceptional malleability.',
    verticalTrend: 'Relativistic contraction in Gold boosts its electron affinity and ionization energy, giving it its signature yellow color.',
    applications: ['Copper electrical wiring', 'Silver antimicrobials & mirrors', 'Gold microelectronics & reserves'],
    description: 'Filled d¹⁰ subshells beneath a single s-electron give Cu, Ag, and Au unmatched conductivity and corrosion resistance.',
  },
  {
    id: 12,
    numberLabel: 'Group 12 (IIB)',
    name: 'Group 12',
    familyName: 'Zinc Group',
    valenceConfig: '(n-1)d¹⁰ ns²',
    typicalOxidation: '+2',
    reactivity: 'Zinc and cadmium dissolve in acids; mercury is a liquid noble-like metal.',
    physicalProperties: 'Markedly lower melting points than earlier d-block groups; Hg is liquid at room temperature.',
    verticalTrend: 'Relativistic s-orbital stabilization makes Mercury reluctant to share electrons, resulting in weak Hg–Hg metallic bonding.',
    applications: ['Zinc galvanizing & enzymes', 'Cadmium solar cells & pigments', 'Mercury barometers & amalgams'],
    description: 'With completely filled d¹⁰ and s² shells, Group 12 behaves more like post-transition main-group divalent metals.',
  },
  {
    id: 13,
    numberLabel: 'Group 13 (IIIA)',
    name: 'Group 13',
    familyName: 'Boron Group (Triels)',
    valenceConfig: 'ns² np¹',
    typicalOxidation: '+3 (Tl also +1)',
    reactivity: 'Boron is a hard covalent metalloid; Al–Tl are reactive metals passivated by oxides.',
    physicalProperties: 'Spans from ultra-hard nonmetallic Boron to soft low-melting Gallium (melts in hand at 303 K).',
    verticalTrend: 'Metallic character increases sharply down the group; the inert-pair effect makes +1 dominant for Thallium.',
    applications: ['Borosilicate lab glass', 'Aluminum aerospace & cans', 'Gallium arsenide semiconductors', 'Indium touchscreens'],
    description: 'Crosses the metalloid-to-metal boundary, showcasing electron-deficient bonding in boron and the inert-pair effect in heavier members.',
  },
  {
    id: 14,
    numberLabel: 'Group 14 (IVA)',
    name: 'Group 14',
    familyName: 'Carbon Group (Tetrels)',
    valenceConfig: 'ns² np²',
    typicalOxidation: '+4, -4, +2',
    reactivity: 'Moderate reactivity; carbon forms vast catenated chains while heavier members turn metallic.',
    physicalProperties: 'Transitions from covalent network insulators/semiconductors (C, Si, Ge) to soft metals (Sn, Pb).',
    verticalTrend: 'Electronegativity drops and metallic behavior grows downward; +2 becomes favored over +4 in Lead.',
    applications: ['Carbon organic life & graphene', 'Silicon microchips', 'Germanium fiber optics', 'Tin solder & Lead batteries'],
    description: 'The backbone of both organic chemistry (Carbon) and semiconductor technology (Silicon and Germanium).',
  },
  {
    id: 15,
    numberLabel: 'Group 15 (VA)',
    name: 'Group 15',
    familyName: 'Pnictogens (Nitrogen Group)',
    valenceConfig: 'ns² np³',
    typicalOxidation: '-3, +3, +5',
    reactivity: 'N₂ is inert due to its triple bond; white phosphorus is pyrophoric; Bi is mildly metallic.',
    physicalProperties: 'Gas (N₂) to waxy/layered solids (P, As, Sb) to heavy brittle metal (Bi).',
    verticalTrend: 'Ability to form -3 anions decreases downward as electronegativity falls; Bi favors +3.',
    applications: ['Nitrogen fertilizers & atmosphere', 'Phosphorus DNA & ATP', 'Arsenic/Antimony semiconductors', 'Bismuth pharmaceuticals'],
    description: 'Half-filled p³ subshells yield elevated ionization energies and diverse oxidation states from -3 nitrides to +5 nitrates.',
  },
  {
    id: 16,
    numberLabel: 'Group 16 (VIA)',
    name: 'Group 16',
    familyName: 'Chalcogens (Oxygen Group)',
    valenceConfig: 'ns² np⁴',
    typicalOxidation: '-2 (also +4, +6 for S–Te)',
    reactivity: 'Oxygen is a powerful oxidizer; reactivity as nonmetals decreases down the column.',
    physicalProperties: 'Diatomic gas (O₂) to polyatomic solids (S₈, Se) to metalloid/metal (Te, Po).',
    verticalTrend: 'Electronegativity and electron affinity peak at O/S and decline down to Polonium, while atomic radius expands.',
    applications: ['Oxygen respiration & steelmaking', 'Sulfur sulfuric acid & vulcanization', 'Selenium photocells', 'Tellurium thermoelectrics'],
    description: 'Two electrons shy of an octet, chalcogens dominate geochemistry, redox biology, and industrial acid synthesis.',
  },
  {
    id: 17,
    numberLabel: 'Group 17 (VIIA)',
    name: 'Group 17',
    familyName: 'Halogens',
    valenceConfig: 'ns² np⁵',
    typicalOxidation: '-1 (also +1, +3, +5, +7)',
    reactivity: 'Most reactive nonmetals; Fluorine is the strongest elemental oxidizing agent.',
    physicalProperties: 'All three phases at STP: gases (F₂, Cl₂), liquid (Br₂), solids (I₂, At).',
    verticalTrend: 'Electronegativity and oxidizing power decrease down the group, while atomic radius, boiling point, and color intensity increase.',
    applications: ['Fluorine Teflon & dental care', 'Chlorine water disinfection & PVC', 'Bromine flame retardants', 'Iodine thyroid health'],
    description: 'One electron short of a filled octet, halogens boast the highest electronegativities and electron affinities on the periodic table.',
  },
  {
    id: 18,
    numberLabel: 'Group 18 (VIIIA)',
    name: 'Group 18',
    familyName: 'Noble Gases',
    valenceConfig: 'ns² np⁶ (He: 1s²)',
    typicalOxidation: '0 (Xe, Kr form +2 to +8 fluorides/oxides)',
    reactivity: 'Extremely unreactive; heavier Xe and Kr form compounds only with F or O.',
    physicalProperties: 'Colorless, odorless monatomic gases with the lowest boiling points in each period.',
    verticalTrend: 'First ionization energy decreases from Helium (highest of all elements) to Radon, enabling Xenon compounds.',
    applications: ['Helium MRI cryogenics', 'Neon signage & lasers', 'Argon welding shield gas', 'Xenon ion thrusters'],
    description: 'Complete valence octets create peak ionization energies and near-zero electron affinities, anchoring the end of every period.',
  },
  {
    id: 'lanthanides',
    numberLabel: '4f Series (Z 57–71)',
    name: 'Lanthanides',
    familyName: 'Rare Earth Inner Transition Metals',
    valenceConfig: '4fⁿ 6s²',
    typicalOxidation: '+3 (Eu/Yb +2, Ce +4)',
    reactivity: 'Reactive silvery metals that tarnish in air and react slowly with cold water.',
    physicalProperties: 'Soft metals with closely similar chemical behavior and sharp optical/magnetic f-orbital transitions.',
    verticalTrend: 'Across the series (La → Lu), poor shielding by 4f electrons causes the steady Lanthanide Contraction in atomic radius.',
    applications: ['Neodymium permanent magnets', 'Europium/Terbium display phosphors', 'Erbium fiber-optic amplifiers'],
    description: 'The 15 elements from Lanthanum to Lutetium fill the buried 4f subshell, producing remarkably uniform +3 chemistry.',
  },
  {
    id: 'actinides',
    numberLabel: '5f Series (Z 89–103)',
    name: 'Actinides',
    familyName: 'Radioactive Inner Transition Metals',
    valenceConfig: '5fⁿ 7s²',
    typicalOxidation: '+3, +4, +5, +6',
    reactivity: 'Highly electropositive and pyrophoric when finely divided; all isotopes are radioactive.',
    physicalProperties: 'Dense silvery metals with complex crystal allotropes (especially Plutonium).',
    verticalTrend: 'Early actinides (Th–Am) show wide oxidation variability because 5f, 6d, and 7s energies overlap; late actinides lock into +3.',
    applications: ['Uranium & Plutonium nuclear energy', 'Americium smoke detectors', 'Californium neutron sources'],
    description: 'Filling the 5f orbitals yields rich multi-valent bonding in light actinides and radioactive decay across the entire series.',
  },
];

export const PERIODS_INFO: PeriodInfo[] = [
  {
    period: 1,
    shells: 1,
    elementCount: 2,
    orbitalsFilled: '1s',
    horizontalTrend:
      'Ionization energy doubles from H (1312 kJ/mol) to He (2372 kJ/mol) while radius contracts from 53 pm to 31 pm.',
    summary: 'Only 2 elements (H, He) fill the innermost n=1 shell.',
  },
  {
    period: 2,
    shells: 2,
    elementCount: 8,
    orbitalsFilled: '2s, 2p',
    horizontalTrend:
      'Textbook periodic sweep: radius drops sharply from Li (167 pm) to Ne (38 pm) while electronegativity climbs from 0.98 to 3.98 (F).',
    summary:
      '8 elements building the n=2 valence shell, introducing carbon, nitrogen, oxygen, and fluorine.',
  },
  {
    period: 3,
    shells: 3,
    elementCount: 8,
    orbitalsFilled: '3s, 3p',
    horizontalTrend:
      'Effective nuclear charge increases left-to-right across Na → Ar, shrinking radii and raising ionization energy with slight dips at Al and S.',
    summary:
      '8 main-group elements filling the n=3 shell, peaking in electron affinity at Chlorine (349 kJ/mol).',
  },
  {
    period: 4,
    shells: 4,
    elementCount: 18,
    orbitalsFilled: '4s, 3d, 4p',
    horizontalTrend:
      'Radius drops rapidly from K to Sc, flattens across the 3d transition metals, then resumes contracting from Ga to Kr.',
    summary: '18 elements introducing the first d-block transition series (Sc–Zn).',
  },
  {
    period: 5,
    shells: 5,
    elementCount: 18,
    orbitalsFilled: '5s, 4d, 5p',
    horizontalTrend:
      'Mirrors Period 4 with larger shells; 4d metals display strong metallic bonding and variable oxidation states up to +8 (Ru).',
    summary: '18 elements spanning Rb to Xe, including the second transition series (Y–Cd).',
  },
  {
    period: 6,
    shells: 6,
    elementCount: 32,
    orbitalsFilled: '6s, 4f, 5d, 6p',
    horizontalTrend:
      '4f lanthanide contraction compresses post-lanthanide radii (Hf–Rn), keeping 5d metals ultra-dense and elevating Gold’s electronegativity.',
    summary:
      '32 elements including the 4f Lanthanide series and heavy relativistic elements like Gold, Mercury, and Lead.',
  },
  {
    period: 7,
    shells: 7,
    elementCount: 32,
    orbitalsFilled: '7s, 5f, 6d, 7p',
    horizontalTrend:
      'Radioactive actinides and superheavy transactinides where strong relativistic spin-orbit effects alter expected periodic trends.',
    summary: '32 elements culminating at Oganesson (Z=118), completing the 7th shell.',
  },
];

export interface TrendPhysicalDrivers {
  energyLevels: string;
  nuclearCharge: string;
  electronAttraction: string;
  coulombicAttraction: string;
}

export interface TrendMetricMeta {
  key: TrendPropertyKey;
  label: string;
  shortLabel: string;
  unit: string;
  colorLight: string;
  colorDark: string;
  strokeClass: string;
  dotClass: string;
  rowDirection: string;
  colDirection: string;
  rowExplanation: string;
  colExplanation: string;
  rowDrivers: TrendPhysicalDrivers;
  colDrivers: TrendPhysicalDrivers;
  definition: string;
}

export const TREND_METRICS: Record<TrendPropertyKey, TrendMetricMeta> = {
  atomicRadius: {
    key: 'atomicRadius',
    label: 'Atomic Radius',
    shortLabel: 'Atomic Radius',
    unit: 'pm',
    colorLight: '#E11D48',
    colorDark: '#FB7185',
    strokeClass: 'text-rose-600 dark:text-rose-400',
    dotClass: 'bg-rose-600 dark:bg-rose-400',
    rowDirection: 'Decreases →',
    colDirection: 'Increases ↓',
    rowExplanation:
      'Decreases left-to-right across a period because protons are added to the nucleus while electrons enter the same principal shell.',
    colExplanation:
      'Increases down a group as each new row adds a higher principal quantum shell (n) outside the core.',
    rowDrivers: {
      energyLevels: 'Constant principal shell (n) and core shielding stay nearly fixed.',
      nuclearCharge: 'Protons (Z) and effective nuclear charge (Z_eff) increase every step.',
      electronAttraction: 'Valence electrons feel a stronger inward pull toward the nucleus.',
      coulombicAttraction: 'Higher q₁ (Z_eff) increases F ∝ q₁q₂/r², contracting the cloud.',
    },
    colDrivers: {
      energyLevels: 'Each row adds a larger principal shell (n) with more shielding core shells.',
      nuclearCharge: 'Total protons rise, but inner shells screen most of the extra positive charge.',
      electronAttraction: 'Outer electrons sit farther out and experience weaker net inward pull.',
      coulombicAttraction: 'Larger distance r sharply reduces F ∝ q₁q₂/r², expanding the atom.',
    },
    definition:
      'Characteristic radius from the atomic nucleus to the outer boundary of the electron cloud (in picometers).',
  },
  ionizationEnergy: {
    key: 'ionizationEnergy',
    label: 'First Ionization Energy',
    shortLabel: 'Ionization Energy',
    unit: 'kJ/mol',
    colorLight: '#D97706',
    colorDark: '#FBBF24',
    strokeClass: 'text-amber-600 dark:text-amber-400',
    dotClass: 'bg-amber-600 dark:bg-amber-400',
    rowDirection: 'Increases →',
    colDirection: 'Decreases ↓',
    rowExplanation:
      'Generally increases left-to-right due to higher effective nuclear charge and smaller radius (with minor subshell dips at p¹ and p⁴).',
    colExplanation:
      'Decreases down a group as outer electrons occupy higher-energy shells farther from nuclear attraction.',
    rowDrivers: {
      energyLevels: 'Same valence shell (n) means no extra inner-shell shielding barrier.',
      nuclearCharge: 'Rising Z_eff tightens hold on the highest-energy valence electron.',
      electronAttraction: 'Electrons are closer to the nucleus and held much more tightly.',
      coulombicAttraction: 'Greater q₁ and smaller r produce much stronger F ∝ q₁q₂/r², requiring more energy to remove e⁻.',
    },
    colDrivers: {
      energyLevels: 'Higher n puts valence electrons in shells farther from the core with heavier shielding.',
      nuclearCharge: 'Core electrons cancel most extra nuclear protons, keeping Z_eff modest.',
      electronAttraction: 'Outer electrons are loosely bound and easier to strip away.',
      coulombicAttraction: 'Increasing distance r weakens F ∝ q₁q₂/r², lowering removal energy.',
    },
    definition:
      'Minimum energy required to remove the most loosely bound electron from a neutral gaseous atom.',
  },
  electronegativity: {
    key: 'electronegativity',
    label: 'Electronegativity',
    shortLabel: 'Electronegativity',
    unit: 'Pauling',
    colorLight: '#0284C7',
    colorDark: '#38BDF8',
    strokeClass: 'text-sky-600 dark:text-sky-400',
    dotClass: 'bg-sky-600 dark:bg-sky-400',
    rowDirection: 'Increases →',
    colDirection: 'Decreases ↓',
    rowExplanation:
      'Increases left-to-right across a period as nuclear charge rises and atomic radius shrinks, pulling bonding electrons closer.',
    colExplanation:
      'Decreases down a group because added electron shells increase distance and shielding from the nucleus.',
    rowDrivers: {
      energyLevels: 'Bonding electrons enter the same valence shell without extra core shielding.',
      nuclearCharge: 'Higher Z_eff lets the nucleus tug strongly on shared electron pairs.',
      electronAttraction: 'Smaller atomic radius brings shared bond electrons closer to the protons.',
      coulombicAttraction: 'Higher q₁ and smaller r boost F ∝ q₁q₂/r² on bonding electrons.',
    },
    colDrivers: {
      energyLevels: 'Extra inner shells insulate bonding electrons from the nucleus.',
      nuclearCharge: 'Shielding offsets added protons so the valence-level pull weakens.',
      electronAttraction: 'Larger radius leaves shared electrons far from the atomic core.',
      coulombicAttraction: 'Larger r drops F ∝ q₁q₂/r², reducing the atom’s pull on shared e⁻.',
    },
    definition:
      'Measure of an atom’s ability to attract shared electrons within a chemical bond (Pauling scale).',
  },
  electronAffinity: {
    key: 'electronAffinity',
    label: 'Electron Affinity',
    shortLabel: 'Electron Affinity',
    unit: 'kJ/mol',
    colorLight: '#059669',
    colorDark: '#34D399',
    strokeClass: 'text-emerald-600 dark:text-emerald-400',
    dotClass: 'bg-emerald-600 dark:bg-emerald-400',
    rowDirection: 'More Exothermic →',
    colDirection: 'Generally Decreases ↓',
    rowExplanation:
      'Becomes more exothermic left-to-right toward Halogens (Group 17), then drops at Noble Gases (Group 18) whose valence shell is full.',
    colExplanation:
      'Generally decreases down a group, though Period 3 nonmetals (Cl, S) exceed Period 2 (F, O) due to less crowding.',
    rowDrivers: {
      energyLevels: 'Incoming electrons enter open spots in the same valence shell (until full at Group 18).',
      nuclearCharge: 'Rising Z_eff makes adding an electron more energetically favorable.',
      electronAttraction: 'Stronger attraction pulls an added electron into a lower-energy state.',
      coulombicAttraction: 'Higher q₁ and smaller r raise F ∝ q₁q₂/r², releasing more energy on capture.',
    },
    colDrivers: {
      energyLevels: 'Added electrons enter higher n shells farther from the nucleus.',
      nuclearCharge: 'Greater shielding weakens net attraction for an incoming electron.',
      electronAttraction: 'Larger shells reduce nuclear pull (though tiny 2p shells have extra e⁻–e⁻ repulsion).',
      coulombicAttraction: 'Greater distance r weakens F ∝ q₁q₂/r² for capturing a new electron.',
    },
    definition:
      'Energy released when a neutral gaseous atom accepts an electron to form a negative ion (higher positive value = stronger release).',
  },
  oxidationStates: {
    key: 'oxidationStates',
    label: 'Oxidation States',
    shortLabel: 'Oxidation States',
    unit: 'charge',
    colorLight: '#7C3AED',
    colorDark: '#A78BFA',
    strokeClass: 'text-violet-600 dark:text-violet-400',
    dotClass: 'bg-violet-600 dark:bg-violet-400',
    rowDirection: '+1 to +7, then −3 to 0 →',
    colDirection: 'Similar Group Charges ↓',
    rowExplanation:
      'Maximum positive state rises from +1 to +7 across main groups before dropping to 0 at Noble Gases, while negative states emerge in Groups 14–17.',
    colExplanation:
      'Elements within the same group share characteristic valence counts and similar dominant oxidation states.',
    rowDrivers: {
      energyLevels: 'Valence electrons occupy the outermost s and p subshells (plus d in transition metals).',
      nuclearCharge: 'Rising Z_eff shifts atoms from losing electrons (cations) to gaining them (anions).',
      electronAttraction: 'Low-pull metals lose e⁻ (+charge); high-pull nonmetals gain e⁻ (−charge).',
      coulombicAttraction: 'Stronger F ∝ q₁q₂/r² on the right prevents electron loss and favors anion formation.',
    },
    colDrivers: {
      energyLevels: 'All group members share the same valence electron count in different n shells.',
      nuclearCharge: 'Heavier elements lose outer electrons more easily, stabilizing lower/positive states.',
      electronAttraction: 'Valence configuration sets how many electrons are needed to reach a stable octet.',
      coulombicAttraction: 'Weaker outer F ∝ q₁q₂/r² makes metallic cations easier to form down a group.',
    },
    definition:
      'Hypothetical formal charges an atom assumes when all bonds are treated as purely ionic.',
  },
};
