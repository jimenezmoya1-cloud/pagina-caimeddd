import React, { useState, useEffect, useRef } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import {
  FileText,
  AlertTriangle,
  Info,
  Download,
  AlertCircle,
  Target,
  Smartphone,
  ExternalLink,
  Sparkles,
  Brain,
  Lightbulb,
  BarChart as BarChartIcon,
  Edit2,
  ThumbsUp,
  Car,
  HeartPulse,
  ShieldCheck,
  Activity,
  Zap,
  Clock,
  Users,
  User,
  Stethoscope,
  Heart,
} from "lucide-react";
import {
  DATOS_INICIALES_PACIENTE,
  SCORES_INICIALES,
  ALERTAS_INICIALES,
} from "./constants";
import ReactMarkdown from "react-markdown";
import {
  DatosPaciente,
  ComponenteScore,
  DatosAlertas,
  AlertaItem,
  ContextoClinico,
} from "./types";
import {
  calcularEdad,
  calcularPuntajeExacto,
  getColorNivel,
  getEstilosCajaNivel,
} from "./utils";
import HeaderComponent from "./components/HeaderComponent";
import HeaderSimple from "./components/HeaderSimple";
import SectionTitle from "./components/SectionTitle";

// Custom Tooltip para mostrar Valor y Puntaje
const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    return (
      <div className="bg-white p-3 border border-slate-200 shadow-xl rounded-xl text-xs font-sans">
        <p className="font-black text-slate-800 mb-1">{data.nombre}</p>
        <p className="text-slate-600 mb-1">
          Valor: <span className="font-bold">{data.valor}</span>
        </p>
        <p className="text-blue-600 font-bold">Score: {data.puntaje}/100</p>
      </div>
    );
  }
  return null;
};

export default function App() {
  // --- INITIALIZATION LOGIC ---
  // Inicialización síncrona desde URL para garantizar datos presentes en el primer render
  const [initialState] = useState(() => {
    const params = new URLSearchParams(window.location.search);

    // 1. Datos Básicos del Paciente
    const p = { ...DATOS_INICIALES_PACIENTE };
    if (params.get("nombre")) p.nombre = params.get("nombre")!;
    if (params.get("doc")) p.documento = params.get("doc")!;

    const pFecha = params.get("fecha_nac");
    if (pFecha) {
      // Soporte para YYYY-MM-DD
      if (pFecha.includes("-")) {
        const parts = pFecha.split("-");
        if (parts.length === 3)
          p.fechaNacimiento = `${parts[2]}/${parts[1]}/${parts[0]}`;
      } else {
        p.fechaNacimiento = pFecha;
      }
    }

    // 2. Banderas de Contexto Clínico
    const _isSCA = params.get("sca") === "true";
    const _isDM2 = params.get("dm2") === "true";
    const _isPluripatologico = false;
    const _isPocaExpectativa = false;
    const _edad = calcularEdad(p.fechaNacimiento);

    const contexto: ContextoClinico = {
      isSCA: _isSCA,
      isDM2: _isDM2,
      isPluripatologico: _isPluripatologico,
      isPocaExpectativa: _isPocaExpectativa,
      edad: _edad,
    };

    // 3. Componentes y Cálculo de Scores Inmediato
    const mapUrl: Record<string, string> = {
      peso: "Peso",
      tension: "Antecedente de hipertensión",
      diabetes: "Antecedente de diabetes",
      nicotina: "Exposición actual de nicotina",
      actividad: "Actividad física",
      sueno: "Sueño",
      empoderamiento: "Empoderamiento en salud",
      adherencia: "Adherencia a medicamentos",
      desconocimiento: "¿Desconoces tu condición?",
      acceso: "Acceso a medicamentos",
    };

    const comps = SCORES_INICIALES.map((comp) => {
      // Buscamos la key del mapa que corresponde al nombre del componente
      const urlKey = Object.keys(mapUrl).find(
        (key) => mapUrl[key] === comp.nombre,
      );

      if (urlKey && params.has(urlKey)) {
        const rawVal = params.get(urlKey)!;
        // Calculamos puntaje inmediatamente usando el valor de la URL
        const valorNumerico = parseFloat(rawVal.replace(",", ".")) || 0;
        const puntaje = calcularPuntajeExacto(
          comp.nombre,
          valorNumerico,
          contexto,
        );
        return { ...comp, valor: rawVal, puntaje };
      }

      // Si no hay parámetro, recalculamos por defecto con el contexto actual (edad, dm2, sca)
      const valorNumerico =
        parseFloat(String(comp.valor).replace(",", ".")) || 0;
      const puntaje = calcularPuntajeExacto(
        comp.nombre,
        valorNumerico,
        contexto,
      );
      return { ...comp, puntaje };
    });

    // 4. Score Global y Meta
    const sumaPuntajes = comps.reduce((acc, curr) => acc + curr.puntaje, 0);
    let globalScore =
      comps.length > 0 ? Math.round(sumaPuntajes / comps.length) : 0;

    const _hasComorbidities = params.get("comorbidities") === "true";
    if (_hasComorbidities) {
      globalScore = Math.max(0, globalScore - 30);
    }

    const nivel =
      globalScore >= 80 ? "Verde" : globalScore > 50 ? "Amarillo" : "Rojo";
    const metaScore = Math.min(globalScore + 12, 100);

    p.scoreGlobal = globalScore;
    p.nivel = nivel;
    p.metaScore = metaScore;

    return {
      paciente: p,
      componentes: comps,
      isSCA: _isSCA,
      isDM2: _isDM2,
      isPluripatologico: _isPluripatologico,
      isPocaExpectativa: _isPocaExpectativa,
      edadCalculada: _edad,
      hasComorbidities: _hasComorbidities,
    };
  });

  // Inicializamos estados con los valores calculados síncronamente
  const [paciente, setPaciente] = useState<DatosPaciente>(
    initialState.paciente,
  );
  const [componentes, setComponentes] = useState<ComponenteScore[]>(
    initialState.componentes,
  );
  const [isGenerando, setIsGenerando] = useState(false);
  const [pdfLibsLoaded, setPdfLibsLoaded] = useState(false);

  const [isSCA, setIsSCA] = useState(initialState.isSCA);
  const [isDM2, setIsDM2] = useState(initialState.isDM2);
  const [isPluripatologico, setIsPluripatologico] = useState(
    initialState.isPluripatologico,
  );
  const [isPocaExpectativa, setIsPocaExpectativa] = useState(
    initialState.isPocaExpectativa,
  );
  const [edadCalculada, setEdadCalculada] = useState(
    initialState.edadCalculada,
  );
  const [hasComorbidities, setHasComorbidities] = useState(
    initialState.hasComorbidities,
  );
  const [isEditing, setIsEditing] = useState(false);

  const page1Ref = useRef<HTMLDivElement>(null);
  const page2Ref = useRef<HTMLDivElement>(null);
  const page3Ref = useRef<HTMLDivElement>(null);
  const page4Ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const loadScript = (src: string) => {
      return new Promise<void>((resolve, reject) => {
        if (document.querySelector(`script[src="${src}"]`)) {
          resolve();
          return;
        }
        const script = document.createElement("script");
        script.src = src;
        script.async = true;
        script.onload = () => resolve();
        script.onerror = (err) => reject(err);
        document.body.appendChild(script);
      });
    };
    Promise.all([
      loadScript(
        "https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js",
      ),
      loadScript(
        "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js",
      ),
    ])
      .then(() => {
        setPdfLibsLoaded(true);
      })
      .catch((err) => console.error("Error cargando librerías de PDF", err));
  }, []);

  // --- AUTO PRINT CHECK ---
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    // Solo imprimir si explícitamente es 'true' Y las librerías ya cargaron.
    if (pdfLibsLoaded && params.get("autoprint") === "true" && !isGenerando) {
      const timer = setTimeout(() => {
        handleSavePDF();
      }, 1500); // 1.5 segundos de espera para asegurar renderizado visual
      return () => clearTimeout(timer);
    }
  }, [pdfLibsLoaded]);

  // Recalcular edad si se edita la fecha manualmente
  useEffect(() => {
    setEdadCalculada(calcularEdad(paciente.fechaNacimiento));
  }, [paciente.fechaNacimiento]);

  // Actualización reactiva de SCORES cuando cambia el contexto
  useEffect(() => {
    const contexto: ContextoClinico = {
      isSCA,
      isDM2,
      isPluripatologico,
      isPocaExpectativa,
      edad: edadCalculada,
    };

    // Calculamos los nuevos componentes
    const newComponents = componentes.map((comp) => {
      const valorNumerico =
        parseFloat(String(comp.valor).replace(",", ".")) || 0;
      const nuevoPuntaje = calcularPuntajeExacto(
        comp.nombre,
        valorNumerico,
        contexto,
      );
      return { ...comp, puntaje: nuevoPuntaje };
    });

    // Verificamos si realmente hubo un cambio en los puntajes
    const scoresChanged = newComponents.some(
      (nc, i) => nc.puntaje !== componentes[i].puntaje,
    );

    if (scoresChanged) {
      setComponentes(newComponents);
    }
  }, [
    isSCA,
    isDM2,
    isPluripatologico,
    isPocaExpectativa,
    edadCalculada,
    componentes,
  ]);

  // Actualizar Score Global cuando cambian los componentes
  useEffect(() => {
    const sumaPuntajes = componentes.reduce(
      (acc, curr) => acc + curr.puntaje,
      0,
    );
    let newGlobalScore =
      componentes.length > 0
        ? Math.round(sumaPuntajes / componentes.length)
        : 0;

    if (hasComorbidities) {
      newGlobalScore = Math.max(0, newGlobalScore - 30);
    }

    if (newGlobalScore !== paciente.scoreGlobal) {
      let newNivel =
        newGlobalScore >= 80
          ? "Verde"
          : newGlobalScore > 50
            ? "Amarillo"
            : "Rojo";
      const newMetaScore = Math.min(newGlobalScore + 12, 100);
      setPaciente((prev) => ({
        ...prev,
        scoreGlobal: newGlobalScore,
        nivel: newNivel,
        metaScore: newMetaScore,
      }));
    }
  }, [componentes, hasComorbidities]);

  const componentesOrdenados = [...componentes].sort(
    (a, b) => b.puntaje - a.puntaje,
  );
  const topPeores = [...componentesOrdenados].reverse().slice(0, 3);

  const getMensajeScore = () => {
    if (paciente.scoreGlobal >= 80)
      return "¡Felicidades! 🎉 Tu perfil refleja una base sólida para tu salud cardiometabólica.";
    if (paciente.scoreGlobal > 50)
      return "Tu perfil muestra señales tempranas que pueden estar afectando tu salud cardiovascular.";
    return "Detectamos factores de riesgo que pueden jugar un papel clave en tu función cardiovascular actual.";
  };

  const getMaiScript = () => {
    const peorComponente = topPeores[0];
    const todosSanos = componentes.every((c) => c.puntaje >= 80);

    if (todosSanos || !peorComponente) {
      return {
        encabezado: `¡Felicidades! Tus resultados hoy son excepcionales. Pero... ¿y mañana?`,
        cuerpo: `El **80% de los infartos** ocurren en personas que se sentían perfectamente bien el día anterior. Las enfermedades cardiovasculares **no avisan**.`,
        factorTitulo: `🟢 TU CAIMED SCORE HOY: VERDE`,
        factorSubtitulo: `Estás en el grupo que más puede beneficiarse de la prevención.`,
        factorDato: `Mantener un score verde requiere **monitoreo activo**. Sin seguimiento, los perfiles más saludables pueden deteriorarse silenciosamente en **12-18 meses**.`,
        comercial: `¿Le cambias el aceite a tu carro cada 10.000 km, verdad? **Tu corazón late 100.000 veces al día.** ¿Cuándo fue la última vez que lo revisaste de verdad?\n\nProteger la salud que ya tienes es la decisión más inteligente. Nuestro programa te da un **seguimiento continuo** para ti, tu médico y tu familia.`,
        ctaText: `Tu salud está bien hoy. Asegurémonos de que siga así.`,
      };
    }

    const scripts: Record<string, any> = {
      Peso: {
        encabezado: `Encontramos algo que necesitas saber hoy, no mañana.`,
        cuerpo: `Hay un componente trabajando en tu contra silenciosamente, con un **impacto directo en tu corazón**.`,
        factorTitulo: `🔴 PESO — ACCIÓN PRIORITARIA ${peorComponente.puntaje} / 100`,
        factorSubtitulo: ``,
        factorDato: `Cada kilo extra obliga a tu corazón a bombear sangre por kilómetros adicionales de tejido. **Genera inflamación crónica** que deteriora tus arterias año tras año.\n\n⚠️ **El sobrepeso multiplica por 3 el riesgo de hipertensión y por 2.5 el de infarto.**`,
        comercial: `Tu CAIMED Score es como el **sensor de tu carro**: hoy te está enviando una señal.\n\nEl mantenimiento preventivo es vital antes de que el daño sea visible. Nuestro equipo médico diseñará **intervenciones reales** para transformar tu peso y tu riesgo cardiovascular.`,
        ctaText: `Tu corazón no puede esperar. Actúa hoy.`,
      },
      "Acceso a medicamentos": {
        encabezado: `Lo que encontramos es prioritario —y tiene solución.`,
        cuerpo: `Hay un componente que está **comprometiendo la efectividad** de todo lo demás.`,
        factorTitulo: `🔴 ACCESO A MEDICAMENTOS — ACCIÓN PRIORITARIA ${peorComponente.puntaje} / 100`,
        factorSubtitulo: ``,
        factorDato: `No tener acceso constante a tus medicamentos es un **riesgo directo para tu salud**. Un día sin medicación desestabiliza meses de control.\n\n⚠️ **Las fluctuaciones en tu tratamiento generan un descontrol que puede ser irreversible.** Tu cuerpo no tiene días de descanso.`,
        comercial: `Imagina que el aceite de tu motor se acaba y solo lo repones cuando puedes. **El daño es silencioso y acumulativo.**\n\nNuestro programa incluye intervención activa para que **nunca más el acceso sea un obstáculo**. Tu médico y tu familia tendrán visibilidad total.`,
        ctaText: `El acceso a tu tratamiento no puede ser una barrera. Nosotros te ayudamos a resolverlo.`,
      },
      "Adherencia a medicamentos": {
        encabezado: `Lo que vemos nos preocupa —y es algo que podemos cambiar juntos.`,
        cuerpo: `Hay un factor que, sin corrección inmediata, hace que **todo lo demás pierda valor**.`,
        factorTitulo: `🔴 ADHERENCIA A MEDICAMENTOS — ACCIÓN PRIORITARIA ${peorComponente.puntaje} / 100`,
        factorSubtitulo: ``,
        factorDato: `Tomar mal un medicamento es tan riesgoso como no tomarlo. Es la **primera causa de hospitalización prevenible**.\n\n⚠️ **El 50% de los pacientes no toman bien sus medicamentos, multiplicando por 4 su riesgo de un evento grave.**`,
        comercial: `Cambiarle el aceite al carro con el equivocado daña el motor más rápido. **Con tus medicamentos pasa lo mismo.**\n\nRevisaremos cada dosis y horario. Entenderás el propósito de cada pastilla para **proteger tu corazón**.`,
        ctaText: `Un medicamento mal tomado no protege. Empecemos hoy.`,
      },
      "Exposición actual de nicotina": {
        encabezado: `Hay algo en tu reporte que no podemos ignorar.`,
        cuerpo: `Un factor está bloqueando tu potencial de salud y **cada día hace más daño**.`,
        factorTitulo: `🔴 EXPOSICIÓN A NICOTINA — ACCIÓN PRIORITARIA ${peorComponente.puntaje} / 100`,
        factorSubtitulo: ``,
        factorDato: `La nicotina aumenta la rigidez vascular y **multiplica el riesgo de infarto**.\n\n⚠️ **Fumar un cigarrillo aumenta tu presión arterial un 10% por 20 minutos.** Multiplica eso por los cigarrillos al día. Tus arterias envejecen hasta **10 años más rápido**.`,
        comercial: `Si a tu carro le echas combustible contaminado, el motor se deteriora rápido. **La nicotina es ese combustible.**\n\nTenemos intervenciones específicas con **acompañamiento médico real**. Dejar de fumar es un proceso, y con nuestro equipo, los resultados son rápidos y medibles.`,
        ctaText: `Cada día importa. Hoy puede ser el día que cambie todo.`,
      },
      "Actividad física": {
        encabezado: `Encontramos algo que tu corazón necesita que sepas.`,
        cuerpo: `Hay un componente que afecta al corazón de maneras que no se sienten —**hasta que sí se sienten**.`,
        factorTitulo: `🔴 ACTIVIDAD FÍSICA — ACCIÓN PRIORITARIA ${peorComponente.puntaje} / 100`,
        factorSubtitulo: ``,
        factorDato: `Sin actividad, el músculo cardíaco pierde eficiencia. **El proceso empieza a los pocos meses de sedentarismo.**\n\n⚠️ **El sedentarismo tiene el mismo impacto que fumar 15 cigarrillos al día.** Tienes un 35% más de probabilidad de sufrir un evento cardiovascular.`,
        comercial: `¿Dejarías tu carro sin usar meses y esperarías que funcione perfecto? **El motor se deteriora sin uso.**\n\nDiseñaremos un **plan de actividad física adaptado a ti**, con seguimiento médico real para mejorar tu score.`,
        ctaText: `El movimiento es medicina. Empecemos con el tuyo.`,
      },
      Sueño: {
        encabezado: `Lo que encontramos ocurre cada noche mientras duermes.`,
        cuerpo: `Un factor opera en tu contra en silencio, mientras el mundo cree que estás descansando.`,
        factorTitulo: `🔴 SUEÑO — ACCIÓN PRIORITARIA ${peorComponente.puntaje} / 100`,
        factorSubtitulo: ``,
        factorDato: `Dormir menos de 7 horas activa hormonas de estrés. **Tu corazón trabaja horas extra mientras duermes.**\n\n⚠️ **El sueño deficiente aumenta un 48% el riesgo de enfermedad coronaria.** Es la única ventana de reparación de tu corazón.`,
        comercial: `Tu carro tiene un período de enfriamiento. Si lo apagas y enciendes antes de tiempo, **el daño interno es real.**\n\nIncluimos protocolos de **higiene del sueño con seguimiento médico** para identificar la causa y corregirla. Entenderás lo que tu cuerpo te dice cada noche.`,
        ctaText: `Esta noche puede ser diferente. Empieza ahora.`,
      },
    };

    return scripts[peorComponente.nombre] || scripts["Peso"]; // Default fallback
  };

  const handleSavePDF = async () => {
    const win = window as any;
    if (!win.html2canvas || !win.jspdf) return;
    setIsGenerando(true);
    try {
      const { jsPDF } = win.jspdf;
      const pdf = new jsPDF("p", "mm", "a4");
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const references = [page1Ref, page2Ref, page3Ref, page4Ref];
      let firstPage = true;
      for (const ref of references) {
        if (ref.current) {
          if (!firstPage) pdf.addPage();
          // Importante: Esperar un poco al renderizado del canvas con configuración de alta calidad
          const canvas = await win.html2canvas(ref.current, {
            scale: 2,
            useCORS: true,
            backgroundColor: firstPage ? "#ffffff" : "#0f172a",
            logging: false,
          });
          const imgData = canvas.toDataURL("image/png");
          const imgProps = pdf.getImageProperties(imgData);
          const imgHeight = (imgProps.height * pdfWidth) / imgProps.width;
          pdf.addImage(imgData, "PNG", 0, 0, pdfWidth, imgHeight);
          firstPage = false;
        }
      }
      pdf.save(`Reporte_Preliminar_${paciente.nombre.replace(/ /g, "_")}.pdf`);
    } catch (error) {
      console.error(error);
    } finally {
      setIsGenerando(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 p-4 md:p-8 font-sans text-slate-800 print:bg-white print:p-0">
      <div className="max-w-6xl mx-auto mb-6 flex flex-col md:flex-row justify-between items-center bg-white p-4 rounded-xl shadow-lg border border-slate-100 print:hidden font-sans">
        <h1 className="text-xl font-extrabold text-slate-700 flex items-center gap-2 uppercase tracking-tighter">
          <FileText className="w-7 h-7 text-blue-600" />
          Reporte Digital
        </h1>
        <div className="flex gap-3">
          <button
            onClick={() => setIsEditing(!isEditing)}
            className={`flex items-center justify-center gap-2 px-6 py-2 rounded-xl shadow-md transition-all font-bold text-sm ${isEditing ? "bg-amber-500 text-white hover:bg-amber-600" : "bg-slate-200 text-slate-700 hover:bg-slate-300"}`}
          >
            <Edit2 className="w-4 h-4" />
            {isEditing ? "Guardar" : "Editar"}
          </button>
          <button
            onClick={handleSavePDF}
            disabled={isGenerando || !pdfLibsLoaded}
            title="Descargar PDF"
            className="flex items-center justify-center gap-2 px-6 py-2 bg-blue-600 text-white rounded-xl shadow-md hover:bg-blue-700 transition-all disabled:bg-slate-400 font-bold text-sm"
          >
            {isGenerando ? (
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
            ) : (
              <Download className="w-4 h-4" />
            )}
            PDF
          </button>
        </div>
      </div>

      <div className="max-w-6xl mx-auto shadow-2xl rounded-2xl overflow-hidden bg-white print:shadow-none print:max-w-full font-sans">
        {/* === PÁGINA 1: RESUMEN === */}
        <div
          ref={page1Ref}
          className="pb-8 bg-white mb-8 print:mb-0 min-h-[297mm] flex flex-col"
        >
          <HeaderComponent
            paciente={paciente}
            edadCalculada={edadCalculada}
            isSCA={isSCA}
            isDM2={isDM2}
          />
          <div className="px-6 md:px-10 py-4 grid grid-cols-1 lg:grid-cols-12 gap-8 flex-grow">
            <div className="lg:col-span-4 flex flex-col gap-8">
              <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm text-center flex flex-col items-center">
                <SectionTitle icon={Target} title="Caimed Score" color="blue" />
                <div className="relative w-52 h-28 mx-auto overflow-hidden mb-4">
                  <div className="absolute top-0 left-0 w-52 h-52 rounded-full border-[28px] border-slate-50 box-border"></div>
                  <div
                    className="absolute top-0 left-0 w-52 h-52 rounded-full border-[28px] border-transparent box-border transition-all duration-1000 ease-out shadow-inner"
                    style={{
                      borderTopColor: getColorNivel(paciente.scoreGlobal),
                      borderRightColor: getColorNivel(paciente.scoreGlobal),
                      transform: `rotate(${135 + paciente.scoreGlobal * 1.8}deg)`,
                    }}
                  ></div>
                </div>
                <div className="relative z-20 -mt-8 mb-4">
                  <span className="text-7xl font-black text-slate-800 tracking-tighter block">
                    {paciente.scoreGlobal}
                    <span className="text-slate-300 text-3xl ml-1 font-light">
                      /100
                    </span>
                  </span>
                  <div className="mt-4">
                    <span
                      className={`text-[10px] font-black uppercase px-8 py-2.5 rounded-full tracking-[0.2em] border shadow-sm bg-white`}
                      style={{
                        color: getColorNivel(paciente.scoreGlobal),
                        borderColor: getColorNivel(paciente.scoreGlobal),
                      }}
                    >
                      {paciente.nivel}
                    </span>
                  </div>

                  <a
                    href="https://caimed.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-8 p-4 rounded-2xl text-xs border bg-slate-50/50 text-slate-600 border-slate-200 italic font-medium leading-relaxed max-w-[280px] block hover:bg-blue-50 hover:border-blue-200 hover:text-blue-700 transition-colors cursor-pointer"
                  >
                    "{getMensajeScore()}"
                  </a>

                  <div className="mt-8 bg-blue-600 text-white rounded-2xl p-4 shadow-lg shadow-blue-500/20 w-full">
                    <div className="flex items-center justify-center gap-2 mb-1">
                      <Target className="w-4 h-4 text-blue-200" />
                      <span className="text-[10px] uppercase font-black text-blue-100 tracking-[0.2em]">
                        Meta de Protección
                      </span>
                    </div>
                    <div className="text-4xl font-black">
                      {paciente.metaScore}
                      <span className="text-lg font-medium opacity-40 ml-1">
                        /100
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-slate-900 rounded-3xl p-8 flex flex-col justify-center items-center text-center shadow-xl border border-slate-800 flex-grow">
                <div className="w-16 h-16 bg-blue-500/20 rounded-2xl flex items-center justify-center mb-6 border border-blue-500/30">
                  <Smartphone className="w-8 h-8 text-blue-400" />
                </div>
                <h4 className="text-2xl font-black text-white mb-3 tracking-tight leading-tight">
                  Activa tu Plan de Salud
                </h4>
                <p className="text-sm text-slate-400 mb-8 leading-relaxed px-4">
                  Suscríbete ahora a nuestro programa completo de medicina
                  cardiopreventiva.
                </p>

                <a
                  href="https://caimed.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full flex items-center justify-center gap-3 px-6 py-4 bg-blue-600 text-white font-black rounded-2xl shadow-xl shadow-blue-600/10 hover:bg-blue-700 hover:-translate-y-1 transition-all uppercase tracking-widest text-xs"
                >
                  Empezar Ahora <ExternalLink className="w-4 h-4" />
                </a>
              </div>
            </div>

            <div className="lg:col-span-8 flex flex-col gap-8">
              <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex-grow">
                <SectionTitle
                  icon={BarChartIcon}
                  title="Perfil de Salud Detallado"
                  color="indigo"
                />
                {isEditing ? (
                  <div className="flex flex-col gap-4 mt-6">
                    {componentes.map((comp, idx) => (
                      <div key={idx} className="flex flex-col gap-1">
                        <label className="text-xs font-bold text-slate-600 uppercase">
                          {comp.nombre}
                        </label>
                        <input
                          type="number"
                          value={comp.valor}
                          onChange={(e) => {
                            const newValor = e.target.value;
                            setComponentes((prev) =>
                              prev.map((c, i) =>
                                i === idx ? { ...c, valor: newValor } : c,
                              ),
                            );
                          }}
                          className="border border-slate-300 rounded-lg px-3 py-2 text-sm font-medium"
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="h-[400px] w-full mt-4">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        layout="vertical"
                        data={componentesOrdenados}
                        margin={{ top: 0, right: 30, left: 10, bottom: 0 }}
                        barCategoryGap="15%"
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          horizontal={true}
                          vertical={false}
                          stroke="#f1f5f9"
                        />
                        <XAxis type="number" domain={[0, 100]} hide />
                        <YAxis
                          dataKey="nombre"
                          type="category"
                          width={240}
                          tick={{
                            fontSize: 13,
                            fill: "#475569",
                            fontWeight: 800,
                          }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          yAxisId="right"
                          orientation="right"
                          dataKey="puntaje"
                          type="category"
                          width={50}
                          tick={{
                            fontSize: 16,
                            fill: "#0f172a",
                            fontWeight: "900",
                          }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(val, index) =>
                            componentesOrdenados[index]
                              ? componentesOrdenados[index].puntaje.toString()
                              : ""
                          }
                        />
                        <Tooltip
                          content={<CustomTooltip />}
                          cursor={{ fill: "#f8fafc" }}
                        />
                        <Bar
                          dataKey="puntaje"
                          radius={[0, 8, 8, 0]}
                          barSize={36}
                          background={{ fill: "#f8fafc", radius: 8 }}
                        >
                          {componentesOrdenados.map((entry, index) => (
                            <Cell
                              key={`cell-${index}`}
                              fill={getColorNivel(entry.puntaje)}
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}

                <div className="mt-8">
                  <button
                    onClick={() => setHasComorbidities(!hasComorbidities)}
                    className={`w-full p-6 rounded-2xl border-2 transition-all duration-300 text-left flex items-center justify-between cursor-pointer ${hasComorbidities ? "bg-red-50 border-red-500 text-red-700" : "bg-emerald-50 border-emerald-500 text-emerald-700"}`}
                  >
                    <div className="flex items-center gap-4">
                      <div
                        className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 ${hasComorbidities ? "bg-red-500 text-white" : "bg-emerald-500 text-white"}`}
                      >
                        {hasComorbidities ? (
                          <AlertTriangle className="w-6 h-6" />
                        ) : (
                          <ThumbsUp className="w-6 h-6" />
                        )}
                      </div>
                      <div className="flex flex-col gap-1">
                        <span className="font-black text-lg leading-tight">
                          {hasComorbidities
                            ? "Según los datos suministrados cuentas con alguna enfermedad como diabetes, hipertensión, colesterol alto, infarto o trombosis cerebral."
                            : "¡Felicitaciones! No detectamos diabetes, hipertensión, colesterol alto, infarto o trombosis cerebral en tus datos suministrados."}
                        </span>
                      </div>
                    </div>
                  </button>
                </div>
              </div>

              <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
                <SectionTitle
                  icon={AlertCircle}
                  title="Componentes Clave a Trabajar"
                  color="red"
                />
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {topPeores.map((comp, idx) => {
                    const estilos = getEstilosCajaNivel(comp.puntaje);
                    return (
                      <div
                        key={idx}
                        className={`flex flex-col items-center justify-center p-6 rounded-2xl shadow-sm border text-center transition-transform hover:scale-[1.02] ${estilos.container}`}
                      >
                        <div
                          className={`w-12 h-12 rounded-full flex items-center justify-center shadow-sm mb-3 border-2 border-white ${estilos.circle}`}
                        >
                          <span
                            className={`text-xl font-black ${estilos.textNumber}`}
                          >
                            {idx + 1}
                          </span>
                        </div>
                        <span className="text-sm font-black text-slate-800 leading-tight mb-2 uppercase tracking-tight">
                          {comp.nombre}
                        </span>
                        <span
                          className={`text-xs font-black bg-white px-4 py-1 rounded-full shadow-inner ${estilos.textScore}`}
                        >
                          {comp.puntaje} / 100
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          <footer className="mt-8 px-10 py-6 border-t border-slate-100 flex flex-col items-center gap-2">
            <div className="flex items-center gap-3 opacity-80 mb-2">
              <div className="h-2 w-2 rounded-full bg-blue-500 animate-pulse"></div>
              <p className="text-[11px] font-bold text-slate-700 uppercase tracking-[0.2em]">
                Caimed · Reporte Preliminar Digital
              </p>
            </div>
            <p className="text-[10px] text-slate-400 text-center max-w-3xl italic leading-relaxed">
              Este reporte corresponde a una evaluación preliminar digital; para
              confirmar hallazgos y diseñar un plan personalizado se requiere
              valoración integral en nuestras sedes.
            </p>
          </footer>
        </div>

        <div className="bg-slate-200 h-8 w-full print:hidden"></div>

        {/* === PÁGINA 2: CAIMED CARDIOPREVENTIVA (Factor) === */}
        <div
          ref={page2Ref}
          className="bg-slate-900 min-h-[297mm] flex flex-col justify-between font-sans text-white relative"
        >
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(37,99,235,0.1),transparent)] pointer-events-none"></div>

          <div className="p-10 md:p-12 border-b border-slate-800 flex justify-between items-center relative z-10">
            <div className="flex items-center gap-5">
              <div className="bg-blue-600 p-4 rounded-3xl shadow-2xl shadow-blue-500/40">
                <HeartPulse className="w-10 h-10 text-white" />
              </div>
              <div>
                <h2 className="text-3xl font-black tracking-tighter">CAIMED</h2>
                <p className="text-blue-400 text-[10px] font-black uppercase tracking-[0.4em]">
                  Cardiopreventiva
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-slate-200 text-lg font-black tracking-tight">
                {paciente.nombre}
              </p>
              <p className="text-slate-600 text-[10px] uppercase tracking-[0.2em] font-bold">
                {paciente.fechaReporte}
              </p>
            </div>
          </div>

          <div className="px-10 md:px-14 py-10 flex-grow relative z-10 flex flex-col justify-center">
            <div className="bg-slate-800/40 backdrop-blur-xl border border-slate-700 rounded-[3rem] p-12 shadow-2xl relative overflow-hidden">
              <div className="absolute top-0 right-0 p-12 opacity-[0.03] rotate-12">
                <Activity className="w-64 h-64" />
              </div>

              <div className="relative z-10">
                <h3 className="text-4xl md:text-5xl font-black mb-8 leading-[1.1] max-w-4xl tracking-tight text-white">
                  {getMaiScript().encabezado}
                </h3>
                <div className="text-slate-300 text-2xl mb-12 max-w-3xl font-medium leading-relaxed whitespace-pre-line markdown-body">
                  <ReactMarkdown>{getMaiScript().cuerpo}</ReactMarkdown>
                </div>

                <div className="bg-gradient-to-br from-slate-800 to-slate-900 border border-slate-600 rounded-[2rem] p-10 shadow-2xl relative overflow-hidden group">
                  <div className="absolute inset-0 bg-blue-500/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
                  <h4 className="text-3xl font-black text-white mb-2 uppercase tracking-tight flex items-center gap-4">
                    {getMaiScript().factorTitulo}
                  </h4>
                  {getMaiScript().factorSubtitulo && (
                    <p className="text-blue-400 font-bold text-xl mb-6">
                      {getMaiScript().factorSubtitulo}
                    </p>
                  )}
                  <div className="flex items-start gap-6 mt-8">
                    <div className="bg-amber-400/10 p-4 rounded-2xl mt-1 shrink-0 shadow-inner shadow-amber-400/20">
                      <Lightbulb className="w-10 h-10 text-amber-400 animate-pulse" />
                    </div>
                    <div className="text-slate-200 text-xl leading-relaxed font-medium whitespace-pre-line markdown-body">
                      <ReactMarkdown>{getMaiScript().factorDato}</ReactMarkdown>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <footer className="p-10 flex flex-col items-center gap-3 border-t border-slate-800 bg-slate-950/30">
            <div className="flex items-center gap-3 opacity-60 mb-2">
              <div className="h-1.5 w-1.5 rounded-full bg-blue-400"></div>
              <p className="text-[10px] font-black text-slate-300 uppercase tracking-[0.4em]">
                Caimed · Análisis Personalizado
              </p>
            </div>
          </footer>
        </div>

        <div className="bg-slate-200 h-8 w-full print:hidden"></div>

        {/* === PÁGINA 3: CAIMED CARDIOPREVENTIVA (Analogía) === */}
        <div
          ref={page3Ref}
          className="bg-slate-900 min-h-[297mm] flex flex-col justify-between font-sans text-white relative"
        >
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(37,99,235,0.1),transparent)] pointer-events-none"></div>

          <div className="p-10 md:p-12 border-b border-slate-800 flex justify-between items-center relative z-10">
            <div className="flex items-center gap-5">
              <div className="bg-blue-600 p-4 rounded-3xl shadow-2xl shadow-blue-500/40">
                <Car className="w-10 h-10 text-white" />
              </div>
              <div>
                <h2 className="text-3xl font-black tracking-tighter">CAIMED</h2>
                <p className="text-blue-400 text-[10px] font-black uppercase tracking-[0.4em]">
                  Cardiopreventiva
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-slate-200 text-lg font-black tracking-tight">
                {paciente.nombre}
              </p>
              <p className="text-slate-600 text-[10px] uppercase tracking-[0.2em] font-bold">
                {paciente.fechaReporte}
              </p>
            </div>
          </div>

          <div className="px-10 md:px-14 py-10 flex-grow relative z-10 flex flex-col justify-center">
            <div className="bg-blue-900/40 backdrop-blur-xl border border-blue-500/30 rounded-[3rem] p-14 shadow-2xl relative overflow-hidden">
              <div className="absolute top-0 right-0 p-12 opacity-[0.05] rotate-12">
                <Zap className="w-64 h-64" />
              </div>

              <div className="relative z-10 flex flex-col items-center text-center">
                <div className="bg-blue-500/20 p-8 rounded-full mb-10 shadow-[0_0_50px_rgba(59,130,246,0.3)]">
                  <Car className="w-20 h-20 text-blue-400" />
                </div>
                <div className="text-slate-200 text-3xl leading-relaxed font-medium whitespace-pre-line max-w-4xl markdown-body">
                  <ReactMarkdown>{getMaiScript().comercial}</ReactMarkdown>
                </div>
              </div>
            </div>
          </div>

          <footer className="p-10 flex flex-col items-center gap-3 border-t border-slate-800 bg-slate-950/30">
            <div className="flex items-center gap-3 opacity-60 mb-2">
              <div className="h-1.5 w-1.5 rounded-full bg-blue-400"></div>
              <p className="text-[10px] font-black text-slate-300 uppercase tracking-[0.4em]">
                Caimed · Prevención Activa
              </p>
            </div>
          </footer>
        </div>

        <div className="bg-slate-200 h-8 w-full print:hidden"></div>

        {/* === PÁGINA 4: CAIMED CARDIOPREVENTIVA (Cierre y CTA) === */}
        <div
          ref={page4Ref}
          className="bg-slate-900 min-h-[297mm] flex flex-col justify-between font-sans text-white relative"
        >
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(37,99,235,0.1),transparent)] pointer-events-none"></div>

          <div className="p-10 md:p-12 border-b border-slate-800 flex justify-between items-center relative z-10">
            <div className="flex items-center gap-5">
              <div className="bg-blue-600 p-4 rounded-3xl shadow-2xl shadow-blue-500/40">
                <ShieldCheck className="w-10 h-10 text-white" />
              </div>
              <div>
                <h2 className="text-3xl font-black tracking-tighter">CAIMED</h2>
                <p className="text-blue-400 text-[10px] font-black uppercase tracking-[0.4em]">
                  Cardiopreventiva
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-slate-200 text-lg font-black tracking-tight">
                {paciente.nombre}
              </p>
              <p className="text-slate-600 text-[10px] uppercase tracking-[0.2em] font-bold">
                {paciente.fechaReporte}
              </p>
            </div>
          </div>

          <div className="px-10 md:px-14 py-10 flex-grow relative z-10 flex flex-col justify-center">
            <div className="bg-slate-800/50 backdrop-blur-xl border border-slate-700 rounded-[3rem] p-12 shadow-2xl relative overflow-hidden mb-12">
              <div className="absolute top-0 right-0 p-12 opacity-[0.03] rotate-12">
                <Users className="w-64 h-64" />
              </div>

              <div className="relative z-10">
                <h4 className="text-4xl font-black text-white mb-8 text-center">
                  ¿Para qué sirve realmente tu reporte CAIMED?
                </h4>
                <p className="text-slate-300 text-2xl mb-10 text-center max-w-3xl mx-auto">
                  Este no es un examen más. Es una herramienta que trabaja para
                  tres personas a la vez:
                </p>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-12">
                  <div className="bg-slate-800/80 border border-slate-600 rounded-3xl p-8 flex flex-col items-center text-center">
                    <div className="bg-blue-500/20 p-4 rounded-full mb-6">
                      <User className="w-8 h-8 text-blue-400" />
                    </div>
                    <strong className="text-blue-400 text-2xl mb-4 block">
                      Para ti
                    </strong>
                    <p className="text-slate-300 text-lg">
                      Entiende tu estado cardiovascular con colores y un puntaje
                      claro. Sin jerga médica. Sin confusión.
                    </p>
                  </div>

                  <div className="bg-slate-800/80 border border-slate-600 rounded-3xl p-8 flex flex-col items-center text-center">
                    <div className="bg-blue-500/20 p-4 rounded-full mb-6">
                      <Stethoscope className="w-8 h-8 text-blue-400" />
                    </div>
                    <strong className="text-blue-400 text-2xl mb-4 block">
                      Para tu médico
                    </strong>
                    <p className="text-slate-300 text-lg">
                      Una guía clínica actualizada para monitorear tu evolución
                      y ajustar tu plan de cuidado.
                    </p>
                  </div>

                  <div className="bg-slate-800/80 border border-slate-600 rounded-3xl p-8 flex flex-col items-center text-center">
                    <div className="bg-blue-500/20 p-4 rounded-full mb-6">
                      <Heart className="w-8 h-8 text-blue-400" />
                    </div>
                    <strong className="text-blue-400 text-2xl mb-4 block">
                      Para tu familia
                    </strong>
                    <p className="text-slate-300 text-lg">
                      Visibilidad real de tu progreso —para que puedan apoyarte
                      de la manera correcta.
                    </p>
                  </div>
                </div>

                <blockquote className="border-l-8 border-blue-500 pl-8 py-6 italic text-slate-300 text-3xl bg-blue-900/20 rounded-r-3xl shadow-lg">
                  "Al igual que llevas tu carro al taller cada 10.000 kilómetros
                  —aunque esté funcionando bien— tu salud cardiovascular
                  necesita mantenimiento preventivo. No esperes a que el motor
                  falle. Ese es el principio de la medicina cardiopreventiva."
                  <span className="block mt-6 text-blue-400 font-black not-italic text-2xl uppercase tracking-wider">
                    — Equipo CAIMED
                  </span>
                </blockquote>

                <p className="mt-12 text-white font-black text-3xl text-center bg-gradient-to-r from-slate-800 to-slate-900 py-8 rounded-3xl border border-slate-700 shadow-2xl">
                  Diseñado para personas como tú. Para el{" "}
                  <span className="text-blue-400">
                    {paciente.nombre.split(" ")[0]}
                  </span>{" "}
                  que quiere llegar lejos —con el motor en perfectas
                  condiciones.
                </p>
              </div>
            </div>

            <div className="bg-gradient-to-r from-blue-700 to-blue-600 rounded-[2.5rem] p-14 flex flex-col md:flex-row items-center justify-between gap-10 shadow-3xl shadow-blue-600/30 border border-blue-400/20 relative overflow-hidden group">
              <div className="absolute inset-0 bg-[linear-gradient(45deg,transparent_25%,rgba(255,255,255,0.05)_50%,transparent_75%)] bg-[length:250%_250%] animate-[shimmer_5s_infinite] pointer-events-none"></div>
              <div className="text-center md:text-left relative z-10">
                <h4 className="text-4xl font-black text-white mb-4 tracking-tighter">
                  {getMaiScript().ctaText}
                </h4>
                <p className="text-blue-100 text-2xl font-medium opacity-90">
                  Únete al programa de{" "}
                  <strong>Medicina Cardiopreventiva</strong> hoy mismo.
                </p>
              </div>
              <a
                href="https://caimed.com"
                target="_blank"
                rel="noopener noreferrer"
                className="bg-white text-blue-600 px-14 py-6 rounded-[2rem] font-black uppercase tracking-[0.2em] text-lg hover:bg-slate-50 hover:scale-105 transition-all shadow-2xl flex items-center gap-4 relative z-10"
              >
                Empezar Ahora <ExternalLink className="w-6 h-6" />
              </a>
            </div>
          </div>

          <footer className="p-10 flex flex-col items-center gap-3 border-t border-slate-800 bg-slate-950/30">
            <div className="flex items-center gap-3 opacity-60 mb-2">
              <div className="h-1.5 w-1.5 rounded-full bg-blue-400"></div>
              <p className="text-[10px] font-black text-slate-300 uppercase tracking-[0.4em]">
                Caimed · Tu Futuro Cardiovascular
              </p>
            </div>
            <p className="text-[10px] text-slate-600 text-center max-w-3xl italic leading-relaxed">
              Este reporte corresponde a una evaluación preliminar digital; para
              confirmar hallazgos y diseñar un plan personalizado se requiere
              valoración integral en nuestras sedes.
            </p>
          </footer>
        </div>
      </div>
      <style>{`
        @keyframes shimmer { 0% { background-position: -125% -125%; } 100% { background-position: 125% 125%; } }
      `}</style>
    </div>
  );
}
�� ����*cascade08���� ����*cascade08��� 25file:///Users/danny/Downloads/Dulce%20%282%29/App.tsx