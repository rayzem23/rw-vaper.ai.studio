import QRCode from 'qrcode';
import { useEffect, useRef, useState } from 'react';

interface PixQrCanvasProps {
  payload: string;
  size?: number;
  className?: string;
}

export function PixQrCanvas({ payload, size = 216, className = '' }: PixQrCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [renderError, setRenderError] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !payload) return;

    let cancelled = false;
    setRenderError(false);

    QRCode.toCanvas(
      canvas,
      payload,
      {
        width: size,
        margin: 2,
        errorCorrectionLevel: 'M',
        color: {
          dark: '#09090B',
          light: '#FFFFFF',
        },
      },
      (err) => {
        if (!cancelled && err) {
          console.error('Erro ao renderizar QR Code Pix:', err);
          setRenderError(true);
        }
      }
    );

    return () => {
      cancelled = true;
    };
  }, [payload, size]);

  if (!payload) return null;

  if (renderError) {
    return (
      <div
        className={`flex items-center justify-center rounded-xl border border-white/10 bg-[#0B0B0E] p-4 text-center text-xs text-[#A1A1AA] ${className}`}
        style={{ width: size, height: size }}
      >
        Não foi possível exibir o QR Code. Use o código Copia e Cola abaixo.
      </div>
    );
  }

  return (
    <div className={`inline-flex rounded-xl bg-white p-2 shadow-lg ${className}`}>
      <canvas ref={canvasRef} width={size} height={size} aria-label="QR Code para pagamento via Pix" />
    </div>
  );
}
