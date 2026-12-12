"use client";

interface WhatsAppButtonProps {
  phoneNumber?: string;
  message?: string;
  position?: "right" | "left"; // ✅ Corregido para que coincida con el CSS
}

export function WhatsAppButton({
  phoneNumber,
  message = "Hola TAXIP, quiero consultar sobre el servicio de taxi.",
  position = "right", // ✅ Por defecto a la derecha
}: WhatsAppButtonProps) {
  // Usa la variable de entorno (inyectada en build) o el número real como fallback
  const number =
    phoneNumber ||
    process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ||
    "5493815044901";

  const whatsappUrl = `https://wa.me/${number}?text=${encodeURIComponent(message)}`;

  return (
    <a
      href={whatsappUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Contactar por WhatsApp"
      className={`whatsapp-float whatsapp-float-${position}`} // ✅ Genera "whatsapp-float-right"
    >
      {/* Ícono oficial de WhatsApp en SVG */}
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <path d="M16.004 0h-.008C7.174 0 0 7.176 0 16c0 3.5.113 6.766 3.207 9.766L1.06 31.06l5.5-2.094A15.9 15.9 0 0 0 16.004 32C24.83 32 32 24.822 32 16S24.83 0 16.004 0zm9.32 22.61c-.39 1.1-1.94 2.02-3.18 2.29-.85.18-1.96.33-5.7-1.22-4.8-1.99-7.87-6.88-8.11-7.2-.23-.32-1.94-2.58-1.94-4.92 0-2.34 1.23-3.49 1.67-3.97.43-.48.94-.6 1.26-.6.32 0 .63.003.91.017.29.014.68-.11 1.06.81.39.94 1.33 3.25 1.45 3.49.12.24.2.51.04.83-.16.32-.24.51-.48.79-.24.28-.5.63-.72.84-.24.24-.49.5-.21.98.28.48 1.25 2.06 2.68 3.34 1.84 1.64 3.39 2.15 3.87 2.39.48.24.76.2 1.04-.12.28-.32 1.2-1.4 1.52-1.88.32-.48.64-.4 1.08-.24.44.16 2.79 1.32 3.27 1.56.48.24.8.36.92.56.12.2.12 1.18-.27 2.28z" />
      </svg>

      {/* Punto de notificación animado */}
      <span className="whatsapp-float-ping" />

      {/* Tooltip al hacer hover */}
      <span className="whatsapp-float-tooltip">¿Necesitás ayuda?</span>
    </a>
  );
}