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

module.exports = { enviarCorreo, enviarCodigoActivacion, enviarCodigoRecuperacion, escapar };
