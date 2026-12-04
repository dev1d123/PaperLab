"""Esquemas de datos Pydantic para el módulo de Química (8 tipos de ejercicios)."""

from typing import Annotated, Any, Dict, List, Literal, Optional, Tuple, Union
from pydantic import BaseModel, Field
from shared.types import BaseAnalysisResult, BoundingBox, SkillId, TutorFeedback, tutor_field


# ==============================================================================
# 1. Torre de Densidades y Flotabilidad (1.° Sec)
# ==============================================================================

class DensityLayer(BaseModel):
    name: str = Field(..., description="Nombre del líquido (ej. 'aceite', 'agua', 'miel', 'alcohol')")
    density_g_cm3: float = Field(..., gt=0.0, description="Densidad del líquido en g/cm³")
    color_hex: str = Field(default="#3B82F6", description="Color representativo en hexadecimal")


class DensityTowerSimulation(BaseModel):
    """1. Torre de Densidades y Principio de Flotabilidad de Arquímedes."""
    exercise_type: Literal["density_tower"] = "density_tower"
    layers: List[DensityLayer] = Field(..., min_length=2, description="Capas de líquidos de arriba hacia abajo")
    object_name: str = Field(default="objeto", description="Nombre del objeto sumergido (ej. 'corcho', 'tuerca', 'madera')")
    object_mass_g: float = Field(..., gt=0.0, description="Masa del cuerpo en gramos")
    object_volume_cm3: float = Field(..., gt=0.0, description="Volumen del cuerpo en cm³")
    object_density_g_cm3: float = Field(..., description="Densidad calculada: masa / volumen (g/cm³)")
    settling_layer_index: int = Field(default=0, description="Índice de la capa (0 a N) en la que se posa o flota el objeto")


# ==============================================================================
# 2. Teoría Cinético-Molecular y Estados de la Materia (1.° Sec)
# ==============================================================================

class KineticStatesSimulation(BaseModel):
    """2. Teoría Cinético-Molecular (Sólido, Líquido y Gas)."""
    exercise_type: Literal["kinetic_states"] = "kinetic_states"
    substance: str = Field(default="H2O", description="Sustancia analizada (ej. 'Agua', 'Hielo', 'Vapor')")
    state_shown: Literal["solid", "liquid", "gas", "all_three"] = Field(
        default="all_three",
        description="Estado representado: 'solid' (vibración fija), 'liquid' (deslizamiento), 'gas' (colisiones libres) o 'all_three'",
    )
    initial_temperature_c: float = Field(default=25.0, description="Temperatura inicial en grados Celsius")
    particle_count: int = Field(default=36, description="Número de partículas para el motor WebAR")
    avg_velocity_factor: float = Field(default=1.0, description="Factor de velocidad de movimiento/vibración")


# ==============================================================================
# 3. Combustión y Consumo de Oxígeno con Vaso Invertido (1.° Sec)
# ==============================================================================

class CandleCombustionSimulation(BaseModel):
    """3. Combustión de Vela en Sistema Cerrado con Consumo de O2."""
    exercise_type: Literal["candle_combustion"] = "candle_combustion"
    candle_height_cm: float = Field(default=5.0, gt=0.0, description="Altura de la vela en cm")
    jar_volume_ml: float = Field(default=250.0, gt=0.0, description="Volumen del vaso o campana en ml")
    initial_oxygen_percent: float = Field(default=21.0, description="Porcentaje inicial de O2 en el aire interior (21%)")
    combustion_time_s: float = Field(..., gt=0.0, description="Tiempo hasta extinguirse la llama (segundos)")
    water_rise_percent: float = Field(default=20.0, description="Porcentaje de volumen del vaso que asciende el agua (aprox 20%)")


# ==============================================================================
# 4. Solubilidad y Saturación (Soluto/Solvente y Precipitado) (1.° Sec)
# ==============================================================================

class SolubilitySaturationSimulation(BaseModel):
    """4. Solubilidad, Curva de Saturación y Precipitado."""
    exercise_type: Literal["solubility_saturation"] = "solubility_saturation"
    solute_name: str = Field(default="NaCl", description="Nombre del soluto (ej. 'Sal (NaCl)', 'Azúcar')")
    water_volume_ml: float = Field(default=100.0, gt=0.0, description="Volumen de agua en ml")
    water_temperature_c: float = Field(default=20.0, description="Temperatura del solvente en °C")
    solute_added_g: float = Field(..., ge=0.0, description="Masa de soluto añadida en gramos")
    max_solubility_g: float = Field(..., gt=0.0, description="Solubilidad máxima a esa temperatura (g por cada V ml)")
    is_saturated: bool = Field(..., description="True si la solución superó el límite de saturación")
    precipitate_g: float = Field(default=0.0, ge=0.0, description="Gramos de soluto que quedan sin disolver en el fondo")


# ==============================================================================
# 5. Reacción Química con Desprendimiento de Gas (2.° Sec)
# ==============================================================================

class GasReactionSimulation(BaseModel):
    """5. Reacción con Desprendimiento de Gas (Vinagre + Bicarbonato) y Conservación de Masa."""
    exercise_type: Literal["gas_reaction"] = "gas_reaction"
    acid_name: str = Field(default="Vinagre (Ácido acético)", description="Reactivo ácido")
    bicarbonate_mass_g: float = Field(default=10.0, gt=0.0, description="Masa de bicarbonato de sodio (g)")
    acid_volume_ml: float = Field(default=50.0, gt=0.0, description="Volumen de vinagre (ml)")
    initial_total_mass_g: float = Field(..., gt=0.0, description="Masa total del sistema cerrado inicial (g)")
    co2_produced_liters: float = Field(..., ge=0.0, description="Volumen de gas CO2 producido (litros)")
    balloon_diameter_cm: float = Field(..., ge=0.0, description="Diámetro del globo al inflarse (cm)")


# ==============================================================================
# 6. Separación de Mezclas: Cromatografía en Papel (2.° Sec)
# ==============================================================================

class ChromatographyBand(BaseModel):
    color_name: str = Field(..., description="Nombre del pigmento separado (ej. 'Amarillo', 'Azul', 'Rojo')")
    color_hex: str = Field(..., description="Código hex del color")
    rf_value: float = Field(..., ge=0.0, le=1.0, description="Factor de retención Rf = d_pigmento / d_solvente")


class MixtureSeparationSimulation(BaseModel):
    """6. Separación de Mezclas por Cromatografía o Métodos Físicos."""
    exercise_type: Literal["mixture_separation"] = "mixture_separation"
    mixture_type: Literal["chromatography", "decantation", "filtration"] = Field(
        default="chromatography",
        description="Técnica de separación",
    )
    sample_name: str = Field(default="Tinta negra", description="Muestra analizada")
    solvent_name: str = Field(default="Alcohol etílico / Agua", description="Fase móvil (solvente)")
    bands: List[ChromatographyBand] = Field(..., min_length=1, description="Bandas de pigmentos separadas por capilaridad")


# ==============================================================================
# 7. Estructura de Lewis a Geometría Molecular 3D (3.° Sec)
# ==============================================================================

class Atom3D(BaseModel):
    element: str = Field(..., description="Símbolo químico (C, H, O, N, Cl, etc.)")
    position: Tuple[float, float, float] = Field(..., description="Coordenadas relativas (x, y, z) en Ångströms")
    charge: float = Field(default=0.0, description="Carga formal")


class Bond3D(BaseModel):
    from_atom: int = Field(..., description="Índice del átomo origen")
    to_atom: int = Field(..., description="Índice del átomo destino")
    bond_type: Literal["single", "double", "triple"] = Field(default="single", description="Tipo de enlace")


class LewisMolecule3DSimulation(BaseModel):
    """7. Conversión de Estructura de Lewis 2D a Molécula 3D en Realidad Aumentada."""
    exercise_type: Literal["lewis_to_3d_molecule"] = "lewis_to_3d_molecule"
    formula: str = Field(..., description="Fórmula química (ej. 'H2O', 'CH4', 'CO2', 'NH3')")
    molecule_name: str = Field(default="Molécula", description="Nombre común o IUPAC (ej. 'Agua', 'Metano')")
    geometry_name: str = Field(..., description="Geometría molecular según RPECV (ej. 'Tetraédrica', 'Angular', 'Lineal')")
    bond_angle_degrees: float = Field(..., gt=0.0, le=180.0, description="Ángulo de enlace característico (grados)")
    atoms: List[Atom3D] = Field(..., min_length=2, description="Lista de átomos para renderizar esferas 3D")
    bonds: List[Bond3D] = Field(default_factory=list, description="Enlaces para renderizar varillas 3D")


# ==============================================================================
# 8. Escala de pH e Indicadores Colorimétricos (4.° Sec)
# ==============================================================================

class PHSample(BaseModel):
    substance_name: str = Field(..., description="Sustancia (ej. 'Zumo de Limón', 'Lejía', 'Agua pura')")
    ph_value: float = Field(..., ge=0.0, le=14.0, description="Valor de pH en escala 0-14")
    indicator_color_hex: str = Field(..., description="Color resultante con el indicador")
    classification: Literal["acid", "neutral", "base"] = Field(..., description="Clasificación cualitativa")


class PhScaleIndicatorSimulation(BaseModel):
    """8. Escala de pH e Indicador de Viraje de Color."""
    exercise_type: Literal["ph_scale_indicator"] = "ph_scale_indicator"
    indicator_used: str = Field(default="Extracto de Col Morada (Antocianina)", description="Indicador utilizado")
    samples: List[PHSample] = Field(..., min_length=1, description="Muestras probadas con viraje de color")


# ==============================================================================
# Unión discriminada y Contrato de Análisis de Química
# ==============================================================================

ChemistrySimulationData = Annotated[
    Union[
        DensityTowerSimulation,
        KineticStatesSimulation,
        CandleCombustionSimulation,
        SolubilitySaturationSimulation,
        GasReactionSimulation,
        MixtureSeparationSimulation,
        LewisMolecule3DSimulation,
        PhScaleIndicatorSimulation,
    ],
    Field(discriminator="exercise_type"),
]


class ChemistryAnalysisResult(BaseAnalysisResult):
    """Contrato de salida estructurada del módulo de Química."""
    skill: SkillId = Field(default=SkillId.CHEMISTRY, description="Identificador del skill: 'chemistry'")
    exercise_type: str = Field(..., description="Tipo canónico de experimento de química identificado")
    simulation_data: ChemistrySimulationData = Field(..., description="Datos validados para la simulación WebAR")
    tutor: TutorFeedback = tutor_field()
