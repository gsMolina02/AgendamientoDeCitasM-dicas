import { Construction } from 'lucide-react';

// Marcador para módulos que aún no tienen interfaz.
export default function Pendiente({ titulo, descripcion }) {
  return (
    <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 flex flex-col items-center justify-center text-center gap-2">
      <div className="w-12 h-12 rounded-2xl bg-slate-50 text-slate-400 border border-slate-200 flex items-center justify-center mb-1">
        <Construction className="w-6 h-6" />
      </div>
      <strong className="text-sm font-bold text-oxford-900">{titulo}</strong>
      <span className="text-xs text-slate-500 max-w-sm">{descripcion}</span>
    </div>
  );
}
