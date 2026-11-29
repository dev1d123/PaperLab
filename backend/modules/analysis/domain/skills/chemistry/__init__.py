"""Implementación del Skill de Química para PaperLab."""

from pathlib import Path
from typing import Any
from modules.analysis.domain.skills.base import Skill
from modules.analysis.domain.skills.chemistry.schema import ChemistryAnalysisResult
from modules.analysis.domain.validators import validate_chemistry_data
from shared.types import SkillId


class ChemistrySkill(Skill[ChemistryAnalysisResult]):
    """Especialista en clasificar y extraer experimentos de química escolar (CNEB Ciclos VI y VII)."""

    skill_id = SkillId.CHEMISTRY
    name = "Química y Transformaciones de la Materia"
    description = (
        "Interpreta torres de densidades, teoría cinético-molecular, combustión con consumo de oxígeno, "
        "solubilidad y saturación, reacciones con desprendimiento de gas, cromatografía de mezclas, "
        "estructuras de Lewis en 3D y escalas colorimétricas de pH."
    )
    confidence_threshold = 0.8

    @property
    def schema(self) -> type[ChemistryAnalysisResult]:
        return ChemistryAnalysisResult

    def validate_deterministic(self, result: ChemistryAnalysisResult) -> list[str]:
        return validate_chemistry_data(result.exercise_type, result.simulation_data)

    @property
    def prompt(self) -> str:
        prompt_path = Path(__file__).resolve().parent / "prompt.md"
        tutor_path = Path(__file__).resolve().parent.parent / "tutor_prompt.md"
        parts = []
        if prompt_path.exists():
            parts.append(prompt_path.read_text(encoding="utf-8").strip())
        if tutor_path.exists():
            parts.append(tutor_path.read_text(encoding="utf-8").strip())
        return "\n\n".join(parts) if parts else "Especialista en Química para PaperLab WebAR."

    @property
    def exercise_catalog(self) -> list[dict[str, Any]]:
        return [
            {
                "id": "density_tower",
                "name": "Torre de Densidades y Flotabilidad",
                "formula": "rho = m / V",
                "webar_overlay": "Probeta 3D estratificada con líquidos y cuerpo flotando según Arquímedes",
            },
            {
                "id": "kinetic_states",
                "name": "Teoría Cinético-Molecular",
                "formula": "Ec = (3/2) * k_B * T",
                "webar_overlay": "Partículas brownianas en sólido (red), líquido (deslizamiento) y gas (expansión)",
            },
            {
                "id": "candle_combustion",
                "name": "Combustión y Consumo de Oxígeno",
                "formula": "Combustible + O2 -> CO2 + H2O",
                "webar_overlay": "Vela encendida bajo vaso invertido con consumo de O2 y ascenso del agua",
            },
            {
                "id": "solubility_saturation",
                "name": "Solubilidad y Precipitado",
                "formula": "S = m_soluto / 100 g H2O",
                "webar_overlay": "Disolución en vaso de precipitados, curva de saturación y cristales en el fondo",
            },
            {
                "id": "gas_reaction",
                "name": "Reacción con Desprendimiento de Gas",
                "formula": "CH3COOH + NaHCO3 -> CH3COONa + H2O + CO2",
                "webar_overlay": "Botella efervescente con globo que se infla y balanza de masa constante",
            },
            {
                "id": "mixture_separation",
                "name": "Cromatografía en Papel",
                "formula": "Rf = d_pigmento / d_solvente",
                "webar_overlay": "Tira de papel filtro con ascenso por capilaridad y separación de bandas de tinta",
            },
            {
                "id": "lewis_to_3d_molecule",
                "name": "Estructura de Lewis a Molécula 3D",
                "formula": "Geometría RPECV (VSEPR)",
                "webar_overlay": "Molécula tridimensional giratoria con esferas atómicas CPK y ángulos espaciales",
            },
            {
                "id": "ph_scale_indicator",
                "name": "Escala de pH e Indicador de Color",
                "formula": "pH = -log[H+]",
                "webar_overlay": "Muestras con viraje de color por gotas de col morada y barra holográfica de pH",
            },
        ]
