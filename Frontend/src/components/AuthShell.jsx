import { CalendarCheck2, CheckCircle2, Clock, FileCheck2, HeartPulse, Lock, ShieldCheck, Sparkles, Video } from 'lucide-react';

// Composición Bento-Editorial a ancho completo para Login, Registro, Verificación y Recuperación.
export default function AuthShell({ subtitulo = 'Sistema de Gestión de Citas Médicas', wide = false, children }) {
  return (
    <section className="flex-1 min-h-screen auth-editorial-bg flex flex-col">
      {/* Cabecera editorial superior */}
      <header className="w-full max-w-[1440px] mx-auto px-5 sm:px-8 xl:px-10 pt-5 pb-2 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#0B2B26] text-clinical-300 flex items-center justify-center shadow-md shadow-[#0B2B26]/20">
            <HeartPulse className="w-5 h-5" />
          </div>
          <div>
            <div className="font-extrabold text-base tracking-tight text-[#0B2B26] leading-none">MedGeneral</div>
            <div className="text-[11px] font-medium text-stone-500 mt-0.5">{subtitulo}</div>
          </div>
        </div>

        <div className="hidden sm:inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/90 border border-stone-200/90 shadow-sm text-xs font-semibold text-[#0B2B26]">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>Consultorios de Medicina General · Ecuador</span>
        </div>
      </header>

      {/* Grid Bento equilibrado de borde a borde */}
      <div className="flex-1 w-full max-w-[1440px] mx-auto px-5 sm:px-8 xl:px-10 py-4 lg:py-6 grid grid-cols-1 lg:grid-cols-12 gap-5 xl:gap-6 items-stretch">
        {/* Columna izquierda (7 cols): Bento completo alineado en altura */}
        <div className="hidden lg:flex lg:col-span-7 flex-col gap-5">
          {/* Tarjeta Póster Principal */}
          <div className="bento-poster-bg flex-1 rounded-[28px] p-8 xl:p-10 text-white relative overflow-hidden border border-white/10 shadow-xl shadow-[#0B2B26]/20 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-4">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-white/10 text-clinical-200 border border-white/15">
                <ShieldCheck className="w-3.5 h-3.5" /> Plataforma clínica verificada
              </span>

              {/* Línea ECG continua y nítida */}
              <svg
                aria-hidden="true"
                viewBox="0 0 260 48"
                className="w-48 xl:w-56 h-10 text-clinical-300"
                fill="none"
              >
                <path
                  className="ecg-line"
                  d="M2 26 H58 L68 26 L77 8 L88 42 L98 18 L107 26 H154 L164 26 L173 12 L183 38 L192 22 L201 26 H258"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            <div className="my-6">
              <h2 className="font-display text-4xl xl:text-[52px] font-semibold tracking-tight leading-[1.06] text-white">
                Medicina general,{' '}
                <span className="italic font-medium text-clinical-200 block mt-1">sin salas de espera.</span>
              </h2>

              <p className="text-sm xl:text-[15px] text-emerald-50/85 leading-relaxed mt-4 max-w-xl">
                Reserva turnos en segundos con médicos generales verificados, cambia tus citas conversando con el
                asistente inteligente y recibe recordatorios automáticos directo en tu correo.
              </p>
            </div>

            {/* 3 métricas clave */}
            <div className="grid grid-cols-3 gap-3.5 pt-6 border-t border-white/15">
              <div className="bg-white/[0.08] rounded-2xl px-4 py-3.5 border border-white/10">
                <div className="text-xl font-extrabold text-clinical-200 leading-none">5 min</div>
                <div className="text-[11px] text-emerald-50/80 mt-1.5">Bloqueo preventivo de turno</div>
              </div>
              <div className="bg-white/[0.08] rounded-2xl px-4 py-3.5 border border-white/10">
                <div className="text-xl font-extrabold text-clinical-200 leading-none">24 h</div>
                <div className="text-[11px] text-emerald-50/80 mt-1.5">Recordatorio automático</div>
              </div>
              <div className="bg-white/[0.08] rounded-2xl px-4 py-3.5 border border-white/10">
                <div className="text-xl font-extrabold text-clinical-200 leading-none">100%</div>
                <div className="text-[11px] text-emerald-50/80 mt-1.5">Médicos con licencia PDF</div>
              </div>
            </div>
          </div>

          {/* Fila inferior: 3 tarjetas Bento que llenan todo el ancho */}
          <div className="grid grid-cols-3 gap-4">
            {/* Tarjeta 1: Pase de cita */}
            <div className="bg-[#FBF8F1] rounded-[24px] p-5 border border-stone-200/90 shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-clinical-800 bg-clinical-100/80 px-2.5 py-1 rounded-full">
                  <CalendarCheck2 className="w-3 h-3" /> Pase de cita
                </span>
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
              </div>

              <div className="my-3.5 pb-3 border-b border-dashed border-stone-300">
                <div className="font-display text-2xl font-semibold text-[#0B2B26] leading-tight">08:30 AM</div>
                <div className="text-[11px] text-stone-500 mt-1">Presencial o telemedicina</div>
              </div>

              <div className="flex items-center justify-between text-[11px] text-stone-600 font-medium">
                <span className="inline-flex items-center gap-1">
                  <Video className="w-3.5 h-3.5 text-clinical-600" /> Enlace incluido
                </span>
                <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Confirmada
                </span>
              </div>
            </div>

            {/* Tarjeta 2: Asistente IA */}
            <div className="bg-[#E5F4F0] rounded-[24px] p-5 border border-clinical-200/80 shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#0B2B26]">
                  <Sparkles className="w-3.5 h-3.5 text-clinical-700" /> Asistente IA
                </span>
                <Clock className="w-3.5 h-3.5 text-clinical-700/70" />
              </div>

              <div className="space-y-2 my-3 text-[11px]">
                <div className="bg-[#0B2B26] text-white px-3 py-1.5 rounded-2xl rounded-br-sm ml-3 shadow-sm">
                  ¿Mueves mi cita al viernes?
                </div>
                <div className="bg-white text-[#0B2B26] px-3 py-1.5 rounded-2xl rounded-bl-sm mr-2 border border-clinical-200/70 font-medium shadow-sm">
                  Listo, confirmada 09:00 ✓
                </div>
              </div>

              <div className="text-[10px] font-semibold text-clinical-800/85">
                Reprogramación guiada al instante
              </div>
            </div>

            {/* Tarjeta 3: Auditoría y seguridad */}
            <div className="bg-white/95 rounded-[24px] p-5 border border-stone-200/90 shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-800 bg-amber-100/80 px-2.5 py-1 rounded-full">
                  <FileCheck2 className="w-3 h-3" /> Seguridad
                </span>
                <Lock className="w-3.5 h-3.5 text-stone-400" />
              </div>

              <div className="my-3.5 space-y-1.5">
                <div className="text-xs font-bold text-[#0B2B26]">Validación oficial</div>
                <p className="text-[11px] text-stone-500 leading-relaxed">
                  Revisión administrativa de licencias médicas PDF y verificación por código de 6 dígitos.
                </p>
              </div>

              <div className="text-[10px] font-semibold text-stone-500">
                Pacientes · Médicos · Admin
              </div>
            </div>
          </div>
        </div>

        {/* Columna derecha (5 cols): tarjeta de formulario alineada de arriba a abajo */}
        <div className="lg:col-span-5 flex flex-col">
          <div className="w-full flex-1 bg-white rounded-[28px] border border-stone-200/90 shadow-2xl shadow-[#0B2B26]/[0.09] overflow-hidden flex flex-col">
            <div className="h-1.5 w-full bg-gradient-to-r from-[#0B2B26] via-clinical-600 to-clinical-400 shrink-0" />
            <div className="flex-1 p-6 sm:p-8 xl:p-9 flex flex-col justify-center">
              <div className={`w-full ${wide ? 'max-w-xl' : 'max-w-md'} mx-auto`}>{children}</div>
            </div>
            <div className="px-6 sm:px-8 py-3.5 bg-[#FAF8F4] border-t border-stone-200/80 flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-500">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#0B2B26]">
                <ShieldCheck className="w-3.5 h-3.5 text-clinical-600" /> Sesión cifrada con JWT
              </span>
              <span>Pacientes · Médicos · Administración</span>
            </div>
          </div>
        </div>
      </div>

      {/* Pie editorial discreto */}
      <footer className="w-full max-w-[1440px] mx-auto px-5 sm:px-8 xl:px-10 pb-4 pt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-500">
        <span>MedGeneral · Plataforma de Atención Primaria</span>
        <span>Acceso seguro · Verificación por correo y licencia médica</span>
      </footer>
    </section>
  );
}
