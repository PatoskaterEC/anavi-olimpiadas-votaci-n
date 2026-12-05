import type { ContestId } from "@/lib/anavi/event";

// Adaptadas del documento «Rúbricas de calificación para jurados Olimpiadas 2026»
// a los nombres de los criterios vigentes en el portal.
export const criterionGuidance: Record<ContestId, Partial<Record<string, string>>> = {
  uniforme: {
    Unidad: "El grupo lleva la camiseta y la falda short del equipo asignado de manera uniforme.",
    Presentación: "Limpieza, orden y buena imagen del grupo.",
    "Identidad del país": "Accesorios sencillos que complementan el uniforme y refuerzan la identidad del país.",
  },
  embajador: {
    Coherencia: "La vestimenta refleja el país asignado.",
    Creatividad: "Uso de recursos originales para representar al país.",
    "Actitud y presencia": "Entusiasmo, seguridad y presencia en escena.",
  },
  pareja: {
    "Presentación deportiva": "El uniforme deportivo está completo y se lleva correctamente.",
    "Identidad y coherencia": "Los accesorios deportivos complementan la presentación y son coherentes con el equipo.",
    "Actitud y presencia": "Entusiasmo, seguridad y presencia de la pareja en escena.",
  },
  pancarta: {
    Coherencia: "La pancarta identifica el país y el curso, y se relaciona con la temática de las Olimpiadas.",
    Creatividad: "Diseño, colores, decoración y una frase de motivación original y llamativa.",
    "Legibilidad y acabado": "La pancarta se lee con facilidad y tiene un acabado cuidado al presentarla al público.",
  },
  show: {
    Creatividad: "Originalidad en la música, los pasos o los accesorios.",
    Representación: "Elementos propios del país asignado.",
    Coordinación: "Sincronía y participación del grupo.",
    Impacto: "Energía, entusiasmo y conexión con el público.",
  },
};
