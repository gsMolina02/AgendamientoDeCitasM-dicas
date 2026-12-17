const dns = require('dns');
const nodemailer = require('nodemailer');
const env = require('../config');

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapar = (s) => String(s).replace(/[&<>"']/g, (c) => ESCAPES[c]);

// Nodemailer resuelve el host con consultas DNS directas, que fallan en algunas redes
// (DNS local, VPN, antivirus). Se resuelve con el resolvedor del sistema y se conecta por IP,
// manteniendo el nombre real para el certificado TLS.
let transporter = null;
async function obtenerTransporter() {
  if (!transporter) {
    const { address } = await dns.promises.lookup(env.smtp.host, { family: 4 });
    transporter = nodemailer.createTransport({
      host: address,
      port: env.smtp.port,
      secure: env.smtp.port === 465,
      auth: { user: env.smtp.user, pass: env.smtp.pass },
      tls: { servername: env.smtp.host },
      connectionTimeout: 10000,
    });
  }
  return transporter;
}

async function enviarCorreo({ to, subject, html, text }) {
  // Sin SMTP configurado, los correos se muestran en consola (útil en desarrollo).
  if (!env.smtp.host) {
    console.log(`\n[CORREO DEV] Para: ${to}\nAsunto: ${subject}\n${text}\n`);
    return { enviado: true, modo: 'consola' };
  }
  try {
    await (await obtenerTransporter()).sendMail({ from: env.mailFrom, to, subject, html, text });
    return { enviado: true, modo: 'smtp' };
  } catch (err) {
    transporter = null; // si la IP del servidor cambió, se vuelve a resolver en el siguiente intento
    // RF-010 3.1: un fallo de correo no debe interrumpir el flujo principal.
    console.error('Error enviando correo:', err.message);
    return { enviado: false, error: err.message };
  }
}

function enviarCodigoActivacion(usuario, codigo) {
  const text = `Hola ${usuario.nombres},\n\nTu código de activación de CitasMed es: ${codigo}\nEste código expira en 15 minutos.`;
  return enviarCorreo({
    to: usuario.email,
    subject: 'CitasMed - Código de activación de tu cuenta',
    text,
    html: `<p>Hola <b>${escapar(usuario.nombres)}</b>,</p>
           <p>Tu código de activación de CitasMed es:</p>
           <h2 style="letter-spacing:4px">${codigo}</h2>
           <p>Este código expira en 15 minutos.</p>`,
  });
}

function enviarCodigoRecuperacion(usuario, codigo) {
  const text = `Hola ${usuario.nombres},\n\nTu código para restablecer tu contraseña en CitasMed es: ${codigo}\nEste código expira en 15 minutos. Si no solicitaste este cambio, ignora este mensaje.`;
  return enviarCorreo({
    to: usuario.email,
    subject: 'CitasMed - Código para restablecer tu contraseña',
    text,
    html: `<p>Hola <b>${escapar(usuario.nombres)}</b>,</p>
           <p>Recibimos una solicitud para restablecer tu contraseña. Tu código de verificación es:</p>
           <h2 style="letter-spacing:4px">${codigo}</h2>
           <p>Este código expira en 15 minutos. Si no realizaste esta solicitud, puedes ignorar este correo.</p>`,
  });
}

function enviarResolucionMedico(usuario, { decision, observacion }) {
  const nombre = escapar(usuario.nombres);
  const obsHtml = observacion ? `<p><b>Observación del administrador:</b> ${escapar(observacion)}</p>` : '';
  const obsTexto = observacion ? `\nObservación del administrador: ${observacion}\n` : '';

  if (decision === 'aprobar') {
    const text = `Hola ${usuario.nombres},\n\nTu solicitud de registro como médico en CitasMed ha sido aprobada. Ya puedes iniciar sesión y configurar tu horario de atención.${obsTexto}`;
    return enviarCorreo({
      to: usuario.email,
      subject: 'CitasMed - Tu cuenta de médico fue aprobada',
      text,
      html: `<p>Hola <b>${nombre}</b>,</p>
             <p>Tu solicitud de registro como médico en <b>MedGeneral / CitasMed</b> ha sido <b>aprobada</b>.</p>
             <p>Ya puedes iniciar sesión y configurar tu horario laboral de atención.</p>${obsHtml}`,
    });
  }

  if (decision === 'subsanar') {
    const text = `Hola ${usuario.nombres},\n\nRevisamos tu solicitud de registro médico y requerimos subsanación de tu documentación.${obsTexto}\nPuedes volver a enviar tu licencia en formato PDF desde la pantalla de registro médico.`;
    return enviarCorreo({
      to: usuario.email,
      subject: 'CitasMed - Subsanación requerida en tu solicitud médica',
      text,
      html: `<p>Hola <b>${nombre}</b>,</p>
             <p>Revisamos tu solicitud de registro médico y necesitamos que corrijas o reenvíes tu documentación.</p>
             ${obsHtml}
             <p>Puedes volver a cargar tu licencia profesional en formato PDF desde la opción <b>Crear cuenta → Médico</b> usando el mismo correo y cédula.</p>`,
    });
  }

  const text = `Hola ${usuario.nombres},\n\nLamentamos informarte que tu solicitud de registro médico en CitasMed ha sido rechazada definitivamente.${obsTexto}`;
  return enviarCorreo({
    to: usuario.email,
    subject: 'CitasMed - Solicitud de registro médico rechazada',
    text,
    html: `<p>Hola <b>${nombre}</b>,</p>
           <p>Lamentamos informarte que tu solicitud de registro como médico en <b>MedGeneral / CitasMed</b> ha sido <b>rechazada definitivamente</b>.</p>
           ${obsHtml}`,
  });
}

function enviarCambioEstadoCuenta(usuario, { estado, motivo }) {
  const nombre = escapar(usuario.nombres);
  if (estado === 'inactiva') {
    const motivoHtml = motivo ? `<p><b>Motivo:</b> ${escapar(motivo)}</p>` : '';
    const motivoTxt = motivo ? `\nMotivo: ${motivo}\n` : '';
    return enviarCorreo({
      to: usuario.email,
      subject: 'CitasMed - Tu cuenta ha sido desactivada',
      text: `Hola ${usuario.nombres},\n\nTe informamos que tu cuenta en CitasMed ha sido desactivada por el administrador.${motivoTxt}\nSi tenías citas futuras agendadas, fueron canceladas automáticamente. Si consideras que se trata de un error, comunícate con administración.`,
      html: `<p>Hola <b>${nombre}</b>,</p>
             <p>Te informamos que tu cuenta en <b>MedGeneral / CitasMed</b> ha sido <b>desactivada</b> por el administrador.</p>
             ${motivoHtml}
             <p>Si tenías citas futuras agendadas, fueron canceladas automáticamente. Si necesitas más información, comunícate con administración.</p>`,
    });
  }

  return enviarCorreo({
    to: usuario.email,
    subject: 'CitasMed - Tu cuenta ha sido reactivada',
    text: `Hola ${usuario.nombres},\n\nTe informamos que tu cuenta en CitasMed ha sido reactivada. Ya puedes iniciar sesión nuevamente.`,
    html: `<p>Hola <b>${nombre}</b>,</p>
           <p>Te informamos que tu cuenta en <b>MedGeneral / CitasMed</b> ha sido <b>reactivada</b>. Ya puedes iniciar sesión nuevamente.</p>`,
  });
}

module.exports = {
  enviarCorreo,
  enviarCodigoActivacion,
  enviarCodigoRecuperacion,
  enviarResolucionMedico,
  enviarCambioEstadoCuenta,
  escapar,
};
