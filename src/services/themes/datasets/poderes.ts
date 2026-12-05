import { DraftItem } from "../types";

interface PowerDef {
  id: string;
  name: string;
  subtitle: string;
}

const RAW_POWERS: PowerDef[] = [
  { id: "pow-telekinesis", name: "Telequinesis", subtitle: "Mover objetos y personas con la mente" },
  { id: "pow-invisibilidad", name: "Invisibilidad", subtitle: "Desaparecer por completo de la vista" },
  { id: "pow-vuelo", name: "Vuelo Supersónico", subtitle: "Desplazarse por el aire a gran velocidad" },
  { id: "pow-teletransporte", name: "Teletransportación", subtitle: "Viajar al instante a cualquier lugar visto" },
  { id: "pow-control-tiempo", name: "Detener el Tiempo", subtitle: "Congelar el flujo temporal unos segundos" },
  { id: "pow-regeneracion", name: "Regeneración Celular", subtitle: "Sanar heridas graves en cuestión de segundos" },
  { id: "pow-superfuerza", name: "Superfuerza", subtitle: "Capacidad física capaz de levantar toneladas" },
  { id: "pow-supervelocidad", name: "Supervelocidad", subtitle: "Moverse y reaccionar más rápido que el sonido" },
  { id: "pow-telepatia", name: "Telepatía", subtitle: "Leer y proyectar pensamientos a distancia" },
  { id: "pow-control-fuego", name: "Piroquinesis", subtitle: "Generar y controlar fuego a voluntad" },
  { id: "pow-control-hielo", name: "Crioquinesis", subtitle: "Congelar humedad y crear estructuras de hielo" },
  { id: "pow-control-rayo", name: "Electroquinesis", subtitle: "Manipular electricidad y descargas eléctricas" },
  { id: "pow-metamorfosis", name: "Cambio de Forma", subtitle: "Adoptar la apariencia física de cualquier ser" },
  { id: "pow-intangibilidad", name: "Intangibilidad", subtitle: "Atravesar muros y materia sólida sin daño" },
  { id: "pow-clonacion", name: "Multiplicación", subtitle: "Crear copias funcionales de uno mismo" },
  { id: "pow-vision-rayos-x", name: "Visión de Rayos X", subtitle: "Ver a través de paredes y objetos opacos" },
  { id: "pow-control-gravedad", name: "Control Gravitatorio", subtitle: "Alterar la gravedad local sobre objetos o zonas" },
  { id: "pow-escudos-energia", name: "Campos de Fuerza", subtitle: "Proyectar barreras de energía casi irrompibles" },
  { id: "pow-absorcion", name: "Absorción de Poderes", subtitle: "Copiar temporalmente habilidades al tocar" },
  { id: "pow-viaje-tiempo", name: "Rebobinar el Tiempo", subtitle: "Volver unos minutos atrás conservando memoria" },
  { id: "pow-hablar-animales", name: "Comunicación Animal", subtitle: "Entender y coordinar a cualquier especie" },
  { id: "pow-control-sombras", name: "Umbraquinesis", subtitle: "Fundirse con las sombras y moldearlas" },
  { id: "pow-vision-futuro", name: "Precognición", subtitle: "Anticipar peligros segundos antes de ocurrir" },
  { id: "pow-invulnerabilidad", name: "Piel Invulnerable", subtitle: "Resistencia extrema frente a impactos y cortes" },
  { id: "pow-control-agua", name: "Hidroquinesis", subtitle: "Dominar corrientes, presión y volumen del agua" },
  { id: "pow-control-metal", name: "Magnetoquinesis", subtitle: "Manipular metales y campos magnéticos" },
  { id: "pow-camuflaje", name: "Camuflaje Adaptativo", subtitle: "Imitar textura y color del entorno al instante" },
  { id: "pow-ilusionismo", name: "Ilusiones Sensoriales", subtitle: "Crear espejismos indistinguibles de la realidad" },
  { id: "pow-curacion", name: "Toque Sanador", subtitle: "Curar enfermedades y lesiones de otras personas" },
  { id: "pow-superinteligencia", name: "Hiperinteligencia", subtitle: "Procesamiento mental y deducción sobrehumana" },
  { id: "pow-control-clima", name: "Atmoquinesis", subtitle: "Invocar tormentas, viento y lluvia localizada" },
  { id: "pow-control-plantas", name: "Fitoquinesis", subtitle: "Acelerar y dirigir el crecimiento vegetal" },
  { id: "pow-tamanio", name: "Alteración de Tamaño", subtitle: "Encogerse a escala diminuta o crecer gigante" },
  { id: "pow-portales", name: "Creación de Portales", subtitle: "Abrir brechas espaciales entre dos puntos" },
  { id: "pow-grito-sonico", name: "Grito Sónico", subtitle: "Emitir ondas acústicas de alto impacto" },
  { id: "pow-inmunidad-toxinas", name: "Inmunidad Total", subtitle: "Resistencia absoluta a venenos y enfermedades" },
  { id: "pow-control-suenos", name: "Oniroquinesis", subtitle: "Entrar y moldear los sueños de otras personas" },
  { id: "pow-tecnopatia", name: "Tecnopatía", subtitle: "Controlar sistemas digitales y máquinas con la mente" },
  { id: "pow-suerte", name: "Manipulación de Suerte", subtitle: "Inclinar probabilidades a favor en cada acción" },
  { id: "pow-memoria-perfecta", name: "Memoria Eidética", subtitle: "Recordar todo lo visto o leído sin olvidar nada" },
  { id: "pow-poliglota", name: "Omnilingüismo", subtitle: "Hablar y comprender al instante cualquier idioma" },
  { id: "pow-succion-energia", name: "Drenaje Vital", subtitle: "Debilitar rivales absorbiendo su energía física" },
  { id: "pow-elasticidad", name: "Elasticidad Extrema", subtitle: "Estirar y deformar el cuerpo sin sufrir daño" },
  { id: "pow-vision-nocturna", name: "Sentidos Aumentados", subtitle: "Oído, olfato y vista de precisión milimétrica" },
  { id: "pow-respirar-agua", name: "Adaptación Anfibia", subtitle: "Respirar y resistir presiones en el fondo marino" },
  { id: "pow-animar-objetos", name: "Animación de Objetos", subtitle: "Dar movimiento autónomo a objetos inanimados" },
  { id: "pow-control-luz", name: "Fotoquinesis", subtitle: "Emitir destellos cegadores y haces de luz sólida" },
  { id: "pow-duplicar-objetos", name: "Duplicación Material", subtitle: "Replicar cualquier objeto pequeño al instante" },
];

export const PODERES_DATASET: DraftItem[] = RAW_POWERS.map((p) => ({
  id: p.id,
  name: p.name,
  subtitle: p.subtitle,
  franchise: "Poderes",
  imageUrl: null,
}));
