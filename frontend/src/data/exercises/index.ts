// 19 Individual Exercise Definitions for PaperLab
import physicsInclinedPlane from './physics_inclined_plane.json';
import physicsPendulum from './physics_pendulum.json';
import physicsProjectile from './physics_projectile.json';
import physicsSpringHooke from './physics_spring_hooke.json';
import physicsMruMruv from './physics_mru_mruv.json';
import physicsAtwoodPulley from './physics_atwood_pulley.json';

import circuitsSimpleLoop from './circuits_simple_loop.json';
import circuitsSeries from './circuits_series.json';
import circuitsParallel from './circuits_parallel.json';
import circuitsSwitch from './circuits_switch.json';
import circuitsRc from './circuits_rc.json';
import circuitsLogicGates from './circuits_logic_gates.json';

import flowchartLogicBlocks from './flowchart_logic_blocks.json';
import codeStepDebugger from './code_step_debugger.json';

import mathSolidGeometry3d from './math_solid_geometry_3d.json';
import mathAnalyticGeometry from './math_analytic_geometry.json';
import mathFunctionGraph from './math_function_graph.json';
import mathEquationSolver from './math_equation_solver.json';
import mathGeometricAngles from './math_geometric_angles.json';

export interface ExerciseDefinition {
  id: string;
  name: string;
  topicId: string;
  topicName: string;
  description: string;
  visual_syntax: {
    primary_shapes: string[];
    secondary_markings: string[];
    bounding_box_cues: Record<string, string>;
  };
  extracted_parameters: Record<string, unknown>;
  physics_model?: Record<string, unknown>;
  math_model?: Record<string, unknown>;
  computational_model?: Record<string, unknown>;
  simulation_render: Record<string, unknown>;
}

const CHEMISTRY_EXERCISES: ExerciseDefinition[] = [
  {
    id: 'chemistry_density_tower',
    name: 'Torre de Densidades y Flotabilidad',
    topicId: 'chemistry',
    topicName: 'Química Escolar',
    description: 'Estratificación de líquidos inmiscibles y principio de Arquímedes',
    visual_syntax: { primary_shapes: ['cylinder', 'liquid_layers'], secondary_markings: ['density_labels'], bounding_box_cues: {} },
    extracted_parameters: { layers: [], object_mass_g: 15, object_volume_cm3: 20 },
    simulation_render: { type: 'density_tower' },
  },
  {
    id: 'chemistry_kinetic_states',
    name: 'Teoría Cinético-Molecular',
    topicId: 'chemistry',
    topicName: 'Química Escolar',
    description: 'Comportamiento de las partículas en sólido, líquido y gas según la temperatura',
    visual_syntax: { primary_shapes: ['boxes', 'particles'], secondary_markings: ['temperature_label'], bounding_box_cues: {} },
    extracted_parameters: { substance: 'H2O', initial_temperature_c: 25 },
    simulation_render: { type: 'kinetic_states' },
  },
  {
    id: 'chemistry_candle_combustion',
    name: 'Combustión y Consumo de Oxígeno',
    topicId: 'chemistry',
    topicName: 'Química Escolar',
    description: 'Vela encendida bajo vaso invertido con ascenso de agua por consumo de comburente',
    visual_syntax: { primary_shapes: ['candle', 'jar', 'flame'], secondary_markings: ['jar_volume'], bounding_box_cues: {} },
    extracted_parameters: { jar_volume_ml: 250, combustion_time_s: 8.5 },
    simulation_render: { type: 'candle_combustion' },
  },
  {
    id: 'chemistry_solubility',
    name: 'Solubilidad y Saturación',
    topicId: 'chemistry',
    topicName: 'Química Escolar',
    description: 'Disolución de soluto en agua y precipitado en el fondo',
    visual_syntax: { primary_shapes: ['beaker', 'precipitate'], secondary_markings: ['solute_mass'], bounding_box_cues: {} },
    extracted_parameters: { solute_added_g: 38, water_temperature_c: 20 },
    simulation_render: { type: 'solubility_saturation' },
  },
  {
    id: 'chemistry_gas_reaction',
    name: 'Reacción con Desprendimiento de Gas',
    topicId: 'chemistry',
    topicName: 'Química Escolar',
    description: 'Vinagre + bicarbonato produciendo CO₂ e inflando un globo con masa constante',
    visual_syntax: { primary_shapes: ['flask', 'balloon', 'bubbles'], secondary_markings: ['mass_label'], bounding_box_cues: {} },
    extracted_parameters: { bicarbonate_mass_g: 10, co2_produced_liters: 1.25 },
    simulation_render: { type: 'gas_reaction' },
  },
  {
    id: 'chemistry_chromatography',
    name: 'Cromatografía en Papel',
    topicId: 'chemistry',
    topicName: 'Química Escolar',
    description: 'Separación por capilaridad de pigmentos de tinta utilizando alcohol',
    visual_syntax: { primary_shapes: ['strip', 'color_bands'], secondary_markings: ['solvent_front'], bounding_box_cues: {} },
    extracted_parameters: { bands: [] },
    simulation_render: { type: 'mixture_separation' },
  },
  {
    id: 'chemistry_lewis_3d',
    name: 'Estructura de Lewis a Molécula 3D',
    topicId: 'chemistry',
    topicName: 'Química Escolar',
    description: 'De fórmula plana a geometría molecular espacial 3D',
    visual_syntax: { primary_shapes: ['formula', 'lewis_dots'], secondary_markings: ['bond_angle'], bounding_box_cues: {} },
    extracted_parameters: { formula: 'H2O', bond_angle_degrees: 104.5 },
    simulation_render: { type: 'lewis_to_3d_molecule' },
  },
  {
    id: 'chemistry_ph_indicator',
    name: 'Escala de pH e Indicador de Color',
    topicId: 'chemistry',
    topicName: 'Química Escolar',
    description: 'Medición de pH con viraje de color por extracto de col morada',
    visual_syntax: { primary_shapes: ['test_tube', 'color_liquid'], secondary_markings: ['ph_number'], bounding_box_cues: {} },
    extracted_parameters: { ph_value: 2.2 },
    simulation_render: { type: 'ph_scale_indicator' },
  },
];

export const ALL_EXERCISES: ExerciseDefinition[] = [
  // Módulo 1: Física (6)
  physicsInclinedPlane,
  physicsPendulum,
  physicsProjectile,
  physicsSpringHooke,
  physicsMruMruv,
  physicsAtwoodPulley,

  // Módulo 2: Circuitos (6)
  circuitsSimpleLoop,
  circuitsSeries,
  circuitsParallel,
  circuitsSwitch,
  circuitsRc,
  circuitsLogicGates,

  // Módulo 3: Algoritmos / Flowcharts (2)
  flowchartLogicBlocks,
  codeStepDebugger,

  // Módulo 4: Matemáticas (5)
  mathSolidGeometry3d,
  mathAnalyticGeometry,
  mathFunctionGraph,
  mathEquationSolver,
  mathGeometricAngles,

  // Módulo 5: Química Escolar (8)
  ...CHEMISTRY_EXERCISES
];

export const getExercisesByModule = (moduleId: string): ExerciseDefinition[] => {
  const normalized = moduleId.toLowerCase().trim();
  if (normalized === 'physics' || normalized === 'fisica') {
    return ALL_EXERCISES.filter((ex) => ex.topicId === 'physics');
  }
  if (normalized === 'circuits' || normalized === 'circuitos') {
    return ALL_EXERCISES.filter((ex) => ex.topicId === 'circuits');
  }
  if (normalized === 'flowcharts' || normalized === 'algorithms' || normalized === 'algoritmos') {
    return ALL_EXERCISES.filter((ex) => ex.topicId === 'algorithms' || ex.topicId === 'flowcharts');
  }
  if (normalized === 'math' || normalized === 'matematicas') {
    return ALL_EXERCISES.filter((ex) => ex.topicId === 'math');
  }
  if (normalized === 'chemistry' || normalized === 'quimica') {
    return ALL_EXERCISES.filter((ex) => ex.topicId === 'chemistry');
  }
  return ALL_EXERCISES;
};

export const getExerciseById = (id: string): ExerciseDefinition | undefined => {
  return ALL_EXERCISES.find((ex) => ex.id === id);
};

