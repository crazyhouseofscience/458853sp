export type ElementCategory =
  | 'alkali-metal'
  | 'alkaline-earth'
  | 'transition-metal'
  | 'post-transition'
  | 'metalloid'
  | 'nonmetal'
  | 'halogen'
  | 'noble-gas'
  | 'lanthanide'
  | 'actinide';

export type SuperGroup = 'metals' | 'metalloids' | 'nonmetals';

export type GroupProfileId =
  | number
  | 'lanthanides'
  | 'actinides'
  | 'metals'
  | 'nonmetals'
  | 'metalloids'
  | 'halogens'
  | 'other-nonmetals';

export type PhaseSTP = 'Solid' | 'Liquid' | 'Gas';

export type OrbitalBlock = 's' | 'p' | 'd' | 'f';

export type TrendPropertyKey =
  | 'electronegativity'
  | 'ionizationEnergy'
  | 'electronAffinity'
  | 'atomicRadius'
  | 'oxidationStates';

export interface ChemicalElement {
  number: number;
  symbol: string;
  name: string;
  atomicMass: number;
  period: number;
  group: number | null; // 1-18 for main/d-block, null for f-block lanthanides/actinides
  gridCol: number; // 1-18 visual column in standard 18-column periodic table
  gridRow: number; // 1-7 for main table, 9 for Lanthanides, 10 for Actinides
  category: ElementCategory;
  phase: PhaseSTP;
  block: OrbitalBlock;
  electronConfig: string;
  shells: number[];
  electronegativity: number | null; // Pauling scale
  ionizationEnergy: number | null; // First ionization energy (kJ/mol)
  electronAffinity: number | null; // kJ/mol
  atomicRadius: number | null; // Empirical/calculated atomic radius in pm
  oxidationStates: number[];
  commonOxidationStates: number[];
  meltingPoint: number | null; // Kelvin
  boilingPoint: number | null; // Kelvin
  density: number | null; // g/cm³
  discoveredBy: string;
  year: number | string;
  summary: string;
}

export interface ElementExtraInfo {
  appearance: string;
  crystalStructure: string;
  magneticOrdering: string;
  covalentRadius: number | null; // pm
  specificHeat: number | null; // J/(g·K)
  thermalConductivity: number | null; // W/(m·K)
  crustAbundance: string;
  etymology: string;
  uses: string[];
}

export interface GroupInfo {
  id: GroupProfileId;
  numberLabel: string;
  name: string;
  familyName: string;
  valenceConfig: string;
  typicalOxidation: string;
  reactivity: string;
  physicalProperties: string;
  verticalTrend: string;
  applications: string[];
  description: string;
}

export interface PeriodInfo {
  period: number;
  shells: number;
  elementCount: number;
  orbitalsFilled: string;
  horizontalTrend: string;
  summary: string;
}

export interface CategoryMeta {
  id: ElementCategory;
  superGroup: SuperGroup;
  label: string;
  shortCode: string;
  description: string;
  tileClasses: string;
  swatchClasses: string;
}
