// Plantilla del correo de citas (RF-010). Maquetada con tablas y estilos en línea para que
// se vea igual en Gmail, Outlook y clientes móviles.
const { escapar } = require('../services/email.service');
const { partesLocales } = require('@citasmed/compartido').tiempo;

const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const MESES_CORTOS = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];

const MARCA = '#257de0';
const FUENTE = "'Inter','Segoe UI',Roboto,Helvetica,Arial,sans-serif";

const TIPOS = {
  confirmacion: {
    titulo: 'Cita confirmada',
    color: '#15803d',
    fondo: '#dcfce7',
    paciente: 'Su cita médica quedó agendada. Estos son los detalles:',
    medico: 'Un paciente agendó una nueva cita en su calendario.',
  },
  reagendamiento: {
    titulo: 'Cita reprogramada',
    color: '#b45309',
    fondo: '#fef3c7',
    paciente: 'Su cita fue movida a una nueva fecha. Tome nota del nuevo horario:',
    medico: 'Una cita de su calendario fue reprogramada.',
  },
  cancelacion: {
    titulo: 'Cita cancelada',
    color: '#b91c1c',
    fondo: '#fee2e2',
    paciente: 'Su cita fue cancelada. Si lo necesita, puede agendar una nueva desde la plataforma.',
    medico: 'Se canceló una cita de su calendario. El horario quedó libre nuevamente.',
  },
  recordatorio: {
    titulo: 'Recordatorio de cita',
    color: MARCA,
    fondo: '#dbeafe',
    paciente: 'Le recordamos que tiene una cita médica en las próximas 24 horas.',
    medico: 'Recordatorio de una cita próxima.',
  },
};

function partesFecha(date) {
  const { fecha, hora, diaSemana } = partesLocales(date);
  const [a, m, d] = fecha.split('-').map(Number);
  return {
    dia: d,
    mesCorto: MESES_CORTOS[m - 1],
    hora,
    larga: `${DIAS[diaSemana]} ${d} de ${MESES[m - 1]} de ${a}`,
    corta: `${DIAS[diaSemana].toLowerCase()} ${d} de ${MESES[m - 1]}`,
  };
}

const fila = (etiqueta, valor) => `
  <tr>
    <td style="padding:10px 0;border-top:1px solid #eef2f7;color:#64748b;font-size:13px;width:120px;vertical-align:top">${etiqueta}</td>
    <td style="padding:10px 0;border-top:1px solid #eef2f7;color:#0f172a;font-size:14px;font-weight:600;vertical-align:top">${valor}</td>
  </tr>`;

const boton = (texto, url, color = MARCA) => `
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto">
    <tr><td style="border-radius:8px;background:${color}">
      <a href="${escapar(url)}" target="_blank" style="display:inline-block;padding:12px 28px;font-family:${FUENTE};font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px">${texto}</a>
    </td></tr>
  </table>`;

/**
 * @param cita        { paciente, medico, inicio, fin?, modalidad, direccion?, enlaceVideollamada?, motivo?, motivoCancelacion? }
 * @param tipo        confirmacion | reagendamiento | cancelacion | recordatorio
 * @param destinatario usuario que recibe el correo (paciente o médico)
 * @param extra       { anterior?: Date, enlacePlataforma: string }
 */
function correoCita(cita, tipo, destinatario, extra) {
  const cfg = TIPOS[tipo];
  const esMedico = destinatario === cita.medico || (destinatario.id && destinatario.id === cita.medico.id);
  const f = partesFecha(cita.inicio);
  const horaFin = cita.fin ? partesLocales(cita.fin).hora : null;
  const virtual = cita.modalidad === 'virtual';
  const cancelada = tipo === 'cancelacion';
  const enlace = extra.enlacePlataforma;

  const urlMapa =
    !virtual && cita.direccion
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(cita.direccion)}`
      : null;

  // ---- Detalle ----
  const filas = [
    esMedico ? fila('Paciente', escapar(cita.paciente.nombres)) : fila('Médico', escapar(cita.medico.nombres)),
    extra.anterior ? fila('Antes', `<span style="color:#94a3b8;text-decoration:line-through;font-weight:400">${escapar(partesFecha(extra.anterior).larga)}, ${partesFecha(extra.anterior).hora}</span>`) : '',
    fila('Modalidad', virtual ? 'Virtual (videollamada)' : 'Presencial'),
    virtual
      ? fila('Enlace', `<a href="${escapar(cita.enlaceVideollamada)}" style="color:${MARCA};word-break:break-all">${escapar(cita.enlaceVideollamada)}</a>`)
      : fila(
          'Dirección',
          `${escapar(cita.direccion || 'Por confirmar')}${urlMapa ? `<br><a href="${escapar(urlMapa)}" target="_blank" style="color:${MARCA};font-size:12px;font-weight:600;text-decoration:none">Ver ubicación en Google Maps →</a>` : ''}`
        ),
    esMedico && cita.motivo ? fila('Motivo', escapar(cita.motivo)) : '',
    cancelada && cita.motivoCancelacion ? fila('Motivo de cancelación', escapar(cita.motivoCancelacion)) : '',
  ].join('');

  // ---- Bloque de fecha ----
  const tachado = cancelada ? 'text-decoration:line-through;' : '';
  const bloqueFecha = `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px">
      <tr>
        <td width="76" style="padding:18px 0 18px 18px;vertical-align:middle">
          <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="58" style="border-radius:10px;overflow:hidden;border:1px solid #e2e8f0;background:#ffffff">
            <tr><td align="center" style="background:${cancelada ? '#94a3b8' : MARCA};color:#ffffff;font-size:11px;font-weight:700;letter-spacing:1px;padding:4px 0">${f.mesCorto}</td></tr>
            <tr><td align="center" style="color:#0f172a;font-size:24px;font-weight:700;padding:6px 0 8px">${f.dia}</td></tr>
          </table>
        </td>
        <td style="padding:18px;vertical-align:middle">
          <div style="font-size:17px;font-weight:700;color:#0f172a;${tachado}">${f.larga}</div>
          <div style="font-size:15px;color:#334155;margin-top:4px;${tachado}">${f.hora}${horaFin ? ` – ${horaFin}` : ''}</div>
        </td>
      </tr>
    </table>`;

  // ---- Llamado a la acción ----
  let accion = boton(esMedico ? 'Ver mi agenda' : 'Ver mis citas', enlace);
  if (virtual && !cancelada && !esMedico) accion = boton('Unirse a la videollamada', cita.enlaceVideollamada, '#15803d');

  // ---- Consejos para el paciente ----
  let consejo = '';
  if (!esMedico && !cancelada) {
    consejo = virtual
      ? 'Conéctese 5 minutos antes desde un lugar tranquilo y verifique su cámara y micrófono.'
      : 'Le recomendamos llegar 10 minutos antes y llevar su cédula de identidad.';
  }

  const html = `<!DOCTYPE html>
<html lang="es">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${cfg.titulo}</title></head>
<body style="margin:0;padding:0;background:#f1f5f9">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0">${cfg.titulo}: ${f.corta}, ${f.hora}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f1f5f9;font-family:${FUENTE}">
    <tr><td align="center" style="padding:32px 16px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px">

        <tr><td style="padding:0 4px 16px">
          <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
            <td style="width:32px;height:32px;background:${MARCA};border-radius:8px;color:#ffffff;font-size:18px;font-weight:700;text-align:center;line-height:32px">+</td>
            <td style="padding-left:10px;font-size:18px;font-weight:700;color:#0f172a">CitasMed</td>
          </tr></table>
        </td></tr>

        <tr><td style="background:#ffffff;border-radius:16px;border:1px solid #e2e8f0;overflow:hidden">
          <div style="height:4px;background:${cfg.color};line-height:4px;font-size:0">&nbsp;</div>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr><td style="padding:28px 32px 8px">
              <span style="display:inline-block;padding:4px 12px;border-radius:999px;background:${cfg.fondo};color:${cfg.color};font-size:12px;font-weight:700;letter-spacing:.3px">${cfg.titulo.toUpperCase()}</span>
              <h1 style="margin:16px 0 6px;font-size:22px;line-height:1.3;color:#0f172a">Hola, ${escapar(destinatario.nombres)}</h1>
              <p style="margin:0;font-size:15px;line-height:1.6;color:#475569">${esMedico ? cfg.medico : cfg.paciente}</p>
            </td></tr>
            <tr><td style="padding:20px 32px 4px">${bloqueFecha}</td></tr>
            <tr><td style="padding:8px 32px 0">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${filas}</table>
            </td></tr>
            ${consejo ? `<tr><td style="padding:16px 32px 0">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
                <td style="background:#eff6ff;border-radius:10px;padding:12px 14px;font-size:13px;line-height:1.5;color:#1e3a8a">${consejo}</td>
              </tr></table>
            </td></tr>` : ''}
            <tr><td style="padding:28px 32px 32px">${accion}</td></tr>
          </table>
        </td></tr>

        <tr><td style="padding:20px 8px 0;text-align:center;font-size:12px;line-height:1.6;color:#94a3b8">
          Este es un mensaje automático de CitasMed, por favor no lo responda.<br>
          ${esMedico ? 'Gestione sus citas' : 'Si necesita cancelar o reprogramar, hágalo'} desde <a href="${escapar(enlace)}" style="color:#64748b">la plataforma</a>.
        </td></tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;

  // Versión en texto plano (clientes sin HTML y filtros de spam).
  const text = [
    `Hola, ${destinatario.nombres}`,
    '',
    `${cfg.titulo.toUpperCase()}`,
    esMedico ? cfg.medico : cfg.paciente,
    '',
    `Fecha: ${f.larga}`,
    `Hora: ${f.hora}${horaFin ? ` - ${horaFin}` : ''}`,
    extra.anterior ? `Fecha anterior: ${partesFecha(extra.anterior).larga}, ${partesFecha(extra.anterior).hora}` : null,
    esMedico ? `Paciente: ${cita.paciente.nombres}` : `Médico: ${cita.medico.nombres}`,
    `Modalidad: ${virtual ? 'Virtual' : 'Presencial'}`,
    virtual ? `Enlace: ${cita.enlaceVideollamada}` : `Dirección: ${cita.direccion || 'Por confirmar'}`,
    urlMapa ? `Cómo llegar (Google Maps): ${urlMapa}` : null,
    esMedico && cita.motivo ? `Motivo: ${cita.motivo}` : null,
    cancelada && cita.motivoCancelacion ? `Motivo de cancelación: ${cita.motivoCancelacion}` : null,
    consejo ? `\n${consejo}` : null,
    '',
    `Ver en CitasMed: ${enlace}`,
  ]
    .filter((l) => l !== null)
    .join('\n');

  return { subject: `${cfg.titulo} · ${f.corta}, ${f.hora} | CitasMed`, html, text };
}

module.exports = { correoCita, TIPOS };
