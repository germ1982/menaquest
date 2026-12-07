'use strict';
/* =====================================================================
 *  LOS PERSONAJES  (para sumar uno nuevo: agregar un bloque a HEROES)
 *
 *  name, clase, desc   lo que se ve en la pantalla de elección
 *  vida, mana, rapidez de 0 a 100
 *  color     color de su poder (brillos, aura)
 *  vestido   [color de arriba, color de abajo];  borde = color de los adornos;  piel = cuello de piel (true/false)
 *  arma      'baston' (cristal en un bastón) o 'orbes' (esferas de energía que giran)
 *  foto      foto real;  cabeza = óvalo de la foto que se usa (cabeza + pelo), en fracciones de la imagen
 *            cx, cy = centro;  rx, ry = medio ancho y medio alto.  brillo = cuánto aclarar la foto.
 * ===================================================================== */
const HEROES = [
    {
        id: 'mena1', name: 'MENA 1', clase: 'Hechicera de Hielo',
        desc: 'Congela a los enemigos con su báculo de cristal. Tranquila y calculadora: nunca pierde la calma, ni siquiera frente a un zombi.',
        vida: 60, mana: 90, rapidez: 55,
        color: '#7fe3ff', vestido: ['#3f7fe8', '#1b3d8f'], borde: '#c4f6ff', piel: false, arma: 'baston', poder: 'hielo',
        habilidades: ['Dardo de Hielo', 'Nova Helada'],
        foto: 'caras/hermana1-magica.webp', cabeza: { cx: 0.504, cy: 0.33, rx: 0.285, ry: 0.27 }, brillo: 1.4,
    },
    {
        id: 'victoria', name: 'VICTORIA', clase: 'Maga de Tormentas',
        desc: 'Invoca esferas de energía y rayos. Valiente, ruidosa y siempre lista para la pelea: primero ataca y después pregunta.',
        vida: 75, mana: 65, rapidez: 70,
        color: '#b79bff', vestido: ['#34479e', '#1a2563'], borde: '#e4eafa', piel: true, arma: 'orbes', poder: 'rayo',
        habilidades: ['Esfera Eléctrica', 'Cadena de Rayos'],
        foto: 'caras/victoria.jpg', cabeza: { cx: 0.54, cy: 0.27, rx: 0.285, ry: 0.225 }, brillo: 1.05,
    },
];

/* lugares reservados para los que vienen después (se ven como siluetas) */
const PROXIMOS = 2;

/* la historia */
const ACTO1 = {
    titulo: 'ACTO I · EL RESCATE DE PAPÁ',
    historia: [
        'Papá inventó una máquina capaz de mantener felices a todos los pueblos.',
        'Al Clan Violeta, un grupo de brujas muy descontentas, esto no le gustó nada... y lo secuestraron.',
        'Las hermanas no se van a quedar de brazos cruzados. ¡A buscarlo!',
    ],
    fases: [
        { n: 1, lugar: 'La Escuela', enemigos: 'Zombis de huerta', jefe: 'El Zombi Mayor' },
        { n: 2, lugar: 'La Barda', enemigos: 'Zombis, abejas, moscas y arañas', jefe: 'Por definir' },
        { n: 3, lugar: 'El Río', enemigos: 'Yacarés, serpientes y pescaditos (a pie o en bote)', jefe: 'El Pulpo Gigante' },
        { n: 4, lugar: 'La Autopista', enemigos: 'Todos los anteriores... ¡y vehículos!', jefe: 'Por definir' },
        { n: 5, lugar: 'El Centro', enemigos: 'El edificio de las brujas', jefe: 'La Bruja Violeta de pelo verde' },
    ],
};
