const nodemailer = require('nodemailer');
const env = require('../config/env');

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapar = (s) => String(s).replace(/[&<>"']/g, (c) => ESCAPES[c]);

// Sin SMTP configurado, los correos se muestran en consola (útil en desarrollo).
const transporter = env.smtp.host
  ? nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.port === 465,
      auth: { user: env.smtp.user, pass: env.smtp.pass },
      connectionTimeout: 5000,
    })
  : null;

async function enviarCorreo({ to, subject, html, text }) {
  if (!transporter) {
    console.log(`\n[CORREO DEV] Para: ${to}\nAsunto: ${subject}\n${text}\n`);
    return { enviado: true, modo: 'consola' };
  }
  try {
    await transporter.sendMail({ from: env.mailFrom, to, subject, html, text });
    return { enviado: true, modo: 'smtp' };
  } catch (err) {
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

module.exports = { enviarCorreo, enviarCodigoActivacion };
