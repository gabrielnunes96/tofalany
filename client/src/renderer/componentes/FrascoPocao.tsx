import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { TipoPocao } from '@tofalando/shared';

/**
 * pocoes-animadas: o frasco de cada poção (RN-1, RN-2), desenhado em SVG a partir do protótipo aprovado
 * (docs/demandas/pocoes-animadas/prototipo). Gira como numa vitrine e o líquido se mexe (RN-3, RN-4); as animações
 * ficam em estilos/base.css (.frasco-*), param com "reduzir movimento" (RN-5) e pausam fora da tela (RNF).
 * Decoração: o leitor de tela não lê (RN-6). Os ids de gradiente e recorte vêm de useId: card, confirmação e aviso
 * podem estar na tela ao mesmo tempo.
 */
export type TamanhoFrasco = 'card' | 'grande' | 'mini';

export function FrascoPocao({ tipo, tamanho = 'card' }: { tipo: TipoPocao; tamanho?: TamanhoFrasco }) {
  const p = `frasco${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const ref = useRef<SVGSVGElement>(null);
  const [visivel, setVisivel] = useState(true);
  useEffect(() => {
    const alvo = ref.current;
    if (!alvo || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver((entradas) => setVisivel(entradas.some((e) => e.isIntersecting)));
    obs.observe(alvo);
    return () => obs.disconnect();
  }, []);
  return (
    <svg
      ref={ref}
      className={`frasco frasco-${tipo} frasco-${tamanho}${visivel ? '' : ' frasco-pausado'}`}
      viewBox="0 0 100 140"
      aria-hidden="true"
      focusable="false"
      data-frasco={tipo}
    >
      {DESENHOS[tipo](p)}
    </svg>
  );
}

const DESENHOS: Record<TipoPocao, (p: string) => ReactNode> = {
  impulso: (p) => (
    <>
      <defs>
        <clipPath id={`${p}-corpo`}>
          <path d="M42 26 V50 L15 117 Q11 128 23 128 H77 Q89 128 85 117 L58 50 V26 Z" />
        </clipPath>
        <linearGradient id={`${p}-liquido`} gradientUnits="userSpaceOnUse" x1="0" y1="70" x2="0" y2="128">
          <stop offset="0" stopColor="#ffe066" />
          <stop offset="0.35" stopColor="#ffb020" />
          <stop offset="0.72" stopColor="#ff7a1a" />
          <stop offset="1" stopColor="#e2401c" />
        </linearGradient>
        <radialGradient id={`${p}-brilho`}>
          <stop offset="0" stopColor="#fff3b0" stopOpacity="0.85" />
          <stop offset="1" stopColor="#fff3b0" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${p}-rolha`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ff9a4d" />
          <stop offset="0.5" stopColor="#d9541a" />
          <stop offset="1" stopColor="#8f2f0c" />
        </linearGradient>
        <linearGradient id={`${p}-volume`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#000" stopOpacity="0.2" />
          <stop offset="0.3" stopColor="#000" stopOpacity="0" />
          <stop offset="0.65" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.4" />
        </linearGradient>
        <linearGradient id={`${p}-vidro`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0.22" />
          <stop offset="0.2" stopColor="#fff" stopOpacity="0.05" />
          <stop offset="0.75" stopColor="#fff" stopOpacity="0.02" />
          <stop offset="0.92" stopColor="#fff" stopOpacity="0.12" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.04" />
        </linearGradient>
      </defs>
      <ellipse cx="50" cy="132" rx="36" ry="4.5" fill="#ff8a1f" opacity="0.3" />
      <ellipse cx="50" cy="131" rx="30" ry="2.6" fill="#000" opacity="0.4" />
      <path d="M42 26 V50 L15 117 Q11 128 23 128 H77 Q89 128 85 117 L58 50 V26 Z" fill="#140c24" opacity="0.32" />
      <g clipPath={`url(#${p}-corpo)`}>
        <path
          className="frasco-onda"
          style={{ '--onda': '-24px' } as CSSProperties}
          fill="#ffd23f"
          opacity="0.75"
          d="M-48 72 q6 -1.8 12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 V140 H-48 Z"
        />
        <path
          className="frasco-onda"
          style={{ '--onda': '32px' } as CSSProperties}
          fill={`url(#${p}-liquido)`}
          d="M-64 75 q8 -2.2 16 0 t16 0 t16 0 t16 0 t16 0 t16 0 t16 0 t16 0 t16 0 t16 0 t16 0 t16 0 t16 0 t16 0 V140 H-64 Z"
        />
        <ellipse className="frasco-pulso" cx="50" cy="110" rx="26" ry="16" fill={`url(#${p}-brilho)`} />
        <g fill="#fff6c8" fillOpacity="0.35" stroke="#fff6c8" strokeWidth="0.8">
          <circle className="frasco-bolha" style={{ '--sobe': '-42px' } as CSSProperties} cx="38" cy="122" r="2" />
          <circle className="frasco-bolha devagar" style={{ '--sobe': '-44px', animationDelay: '-2.6s' } as CSSProperties} cx="47" cy="124" r="2.6" />
          <circle className="frasco-bolha" style={{ '--sobe': '-40px', animationDelay: '-1.4s' } as CSSProperties} cx="56" cy="121" r="1.6" />
          <circle className="frasco-bolha devagar" style={{ '--sobe': '-42px', animationDelay: '-5.8s' } as CSSProperties} cx="63" cy="123" r="2.2" />
          <circle className="frasco-bolha" style={{ '--sobe': '-30px', animationDelay: '-3s' } as CSSProperties} cx="44" cy="110" r="1.4" />
          <circle className="frasco-bolha devagar" style={{ '--sobe': '-30px', animationDelay: '-0.8s' } as CSSProperties} cx="58" cy="108" r="1.8" />
        </g>
        {/* faíscas dentro do líquido */}
        <g fill="#fffbe0">
          <g transform="translate(40 96)">
            <path
              className="frasco-faisca"
              style={{ animationDelay: '-0.6s' } as CSSProperties}
              d="M0 -3.5 L0.9 -0.9 L3.5 0 L0.9 0.9 L0 3.5 L-0.9 0.9 L-3.5 0 L-0.9 -0.9 Z"
            />
          </g>
          <g transform="translate(62 102)">
            <path
              className="frasco-faisca"
              style={{ animationDelay: '-2.6s' } as CSSProperties}
              d="M0 -3 L0.8 -0.8 L3 0 L0.8 0.8 L0 3 L-0.8 0.8 L-3 0 L-0.8 -0.8 Z"
            />
          </g>
        </g>
        <rect x="0" y="0" width="100" height="140" fill={`url(#${p}-volume)`} />
        {/* marcas no vidro: raio na frente, graduação atrás */}
        <path
          className="frasco-marca"
          style={{ '--r': '24px' } as CSSProperties}
          fill="#fffaf0"
          fillOpacity="0.7"
          stroke="#7a2a05"
          strokeOpacity="0.35"
          strokeWidth="0.8"
          d="M53 86 L43 101 H50 L46 114 L58 97 H51 L55 86 Z"
        />
        <path
          className="frasco-marca-verso"
          style={{ '--r': '24px' } as CSSProperties}
          fill="none"
          stroke="#fffaf0"
          strokeOpacity="0.55"
          strokeWidth="1.4"
          strokeLinecap="round"
          d="M45 93 H55 M47 99 H53 M45 105 H55"
        />
      </g>
      <path d="M42 26 V50 L15 117 Q11 128 23 128 H77 Q89 128 85 117 L58 50 V26 Z" fill={`url(#${p}-vidro)`} />
      <g className="frasco-reflexo" fill="none" stroke="#fff" strokeLinecap="round">
        <path d="M39 58 L24 106" strokeWidth="3" strokeOpacity="0.5" />
        <path d="M45 30 V46" strokeWidth="1.6" strokeOpacity="0.45" />
      </g>
      <path
        d="M42 26 V50 L15 117 Q11 128 23 128 H77 Q89 128 85 117 L58 50 V26 Z"
        fill="none"
        stroke="#0c0818"
        strokeOpacity="0.7"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path
        d="M42 26 V50 L15 117 Q11 128 23 128 H77 Q89 128 85 117 L58 50 V26 Z"
        fill="none"
        stroke="#fff"
        strokeOpacity="0.55"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <rect x="38.5" y="22" width="23" height="6" rx="3" fill="#ffe9d6" fillOpacity="0.3" stroke="#0c0818" strokeOpacity="0.6" strokeWidth="1" />
      <rect x="42" y="9" width="16" height="15" rx="2.5" fill={`url(#${p}-rolha)`} stroke="#0c0818" strokeOpacity="0.6" strokeWidth="1" />
      <path d="M43.5 12 H56.5" stroke="#ffd7b0" strokeOpacity="0.6" strokeWidth="1.2" strokeLinecap="round" />
      {/* faíscas saindo da rolha */}
      <g fill="#ffe680">
        <g transform="translate(35 13)">
          <path className="frasco-faisca" d="M0 -4 L1 -1 L4 0 L1 1 L0 4 L-1 1 L-4 0 L-1 -1 Z" />
        </g>
        <g transform="translate(66 9)">
          <path
            className="frasco-faisca"
            style={{ animationDelay: '-1.2s' } as CSSProperties}
            d="M0 -4.5 L1.1 -1.1 L4.5 0 L1.1 1.1 L0 4.5 L-1.1 1.1 L-4.5 0 L-1.1 -1.1 Z"
          />
        </g>
        <g transform="translate(57 3)">
          <path
            className="frasco-faisca"
            style={{ animationDelay: '-2.4s' } as CSSProperties}
            d="M0 -3 L0.8 -0.8 L3 0 L0.8 0.8 L0 3 L-0.8 0.8 L-3 0 L-0.8 -0.8 Z"
          />
        </g>
        <g transform="translate(41 3)">
          <path
            className="frasco-faisca"
            style={{ animationDelay: '-3.2s' } as CSSProperties}
            d="M0 -3.5 L0.9 -0.9 L3.5 0 L0.9 0.9 L0 3.5 L-0.9 0.9 L-3.5 0 L-0.9 -0.9 Z"
          />
        </g>
      </g>
    </>
  ),
  grupo: (p) => (
    <>
      <defs>
        <clipPath id={`${p}-corpo`}>
          <path d="M43 26 V56.7 A36 36 0 1 0 57 56.7 V26 Z" />
        </clipPath>
        <linearGradient id={`${p}-liquido`} gradientUnits="userSpaceOnUse" x1="0" y1="76" x2="0" y2="128">
          <stop offset="0" stopColor="#8ff7e0" />
          <stop offset="0.3" stopColor="#2fd9b9" />
          <stop offset="0.72" stopColor="#13a3a0" />
          <stop offset="1" stopColor="#0a6676" />
        </linearGradient>
        <radialGradient id={`${p}-brilho`}>
          <stop offset="0" stopColor="#d9fff6" stopOpacity="0.7" />
          <stop offset="1" stopColor="#d9fff6" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${p}-tampa`} cx="0.35" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#e6fffa" />
          <stop offset="0.45" stopColor="#5fe6cc" />
          <stop offset="1" stopColor="#0d7f80" />
        </radialGradient>
        <radialGradient id={`${p}-volume`} cx="0.42" cy="0.4" r="0.62">
          <stop offset="0.55" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#00222a" stopOpacity="0.5" />
        </radialGradient>
        <linearGradient id={`${p}-vidro`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0.22" />
          <stop offset="0.2" stopColor="#fff" stopOpacity="0.05" />
          <stop offset="0.75" stopColor="#fff" stopOpacity="0.02" />
          <stop offset="0.92" stopColor="#fff" stopOpacity="0.12" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.04" />
        </linearGradient>
      </defs>
      <ellipse cx="50" cy="132" rx="34" ry="4.5" fill="#2fd9b9" opacity="0.28" />
      <ellipse cx="50" cy="131" rx="24" ry="2.4" fill="#000" opacity="0.4" />
      <path d="M43 26 V56.7 A36 36 0 1 0 57 56.7 V26 Z" fill="#140c24" opacity="0.32" />
      <g clipPath={`url(#${p}-corpo)`}>
        <path
          className="frasco-onda"
          style={{ '--onda': '-24px' } as CSSProperties}
          fill="#7ff0d8"
          opacity="0.7"
          d="M-48 78 q6 -1.6 12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 V140 H-48 Z"
        />
        <path
          className="frasco-onda"
          style={{ '--onda': '30px' } as CSSProperties}
          fill={`url(#${p}-liquido)`}
          d="M-60 80 q7.5 -2 15 0 t15 0 t15 0 t15 0 t15 0 t15 0 t15 0 t15 0 t15 0 t15 0 t15 0 t15 0 t15 0 t15 0 t15 0 V140 H-60 Z"
        />
        <circle className="frasco-pulso" cx="50" cy="104" r="20" fill={`url(#${p}-brilho)`} />
        {/* a roda: cinco bolinhas juntas */}
        <g className="frasco-roda" stroke="#064e57" strokeOpacity="0.45" strokeWidth="0.8">
          <circle cx="50" cy="91" r="3.6" fill="#ffffff" />
          <circle cx="62.4" cy="100" r="3.6" fill="#b8fff0" />
          <circle cx="57.6" cy="114.5" r="3.6" fill="#7df3ff" />
          <circle cx="42.4" cy="114.5" r="3.6" fill="#d9ffb8" />
          <circle cx="37.6" cy="100" r="3.6" fill="#e6fffb" />
        </g>
        <circle cx="50" cy="104" r="2" fill="#e8fffb" opacity="0.8" />
        <rect x="0" y="0" width="100" height="140" fill={`url(#${p}-volume)`} />
        {/* marcas no vidro: três argolas (o grupo) na frente, ponto atrás */}
        <g className="frasco-marca" style={{ '--r': '26px' } as CSSProperties} fill="none" stroke="#f0fffb" strokeOpacity="0.75" strokeWidth="1.3">
          <circle cx="46.5" cy="70" r="3.6" />
          <circle cx="53.5" cy="70" r="3.6" />
          <circle cx="50" cy="64" r="3.6" />
        </g>
        <circle className="frasco-marca-verso" style={{ '--r': '26px' } as CSSProperties} cx="50" cy="68" r="2" fill="#f0fffb" fillOpacity="0.6" />
      </g>
      <path d="M43 26 V56.7 A36 36 0 1 0 57 56.7 V26 Z" fill={`url(#${p}-vidro)`} />
      <g className="frasco-reflexo" fill="none" stroke="#fff" strokeLinecap="round">
        <path d="M23 86 A28 28 0 0 1 38 65" strokeWidth="3.2" strokeOpacity="0.55" />
        <circle cx="26" cy="99" r="1.3" fill="#fff" fillOpacity="0.6" stroke="none" />
        <path d="M46 30 V52" strokeWidth="1.5" strokeOpacity="0.45" />
      </g>
      <path d="M43 26 V56.7 A36 36 0 1 0 57 56.7 V26 Z" fill="none" stroke="#0c0818" strokeOpacity="0.7" strokeWidth="3" strokeLinejoin="round" />
      <path d="M43 26 V56.7 A36 36 0 1 0 57 56.7 V26 Z" fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="1.2" strokeLinejoin="round" />
      <rect x="39.5" y="22" width="21" height="6" rx="3" fill="#e6fffa" fillOpacity="0.3" stroke="#0c0818" strokeOpacity="0.6" strokeWidth="1" />
      <rect x="45.5" y="15" width="9" height="8" rx="1.5" fill="#3cc9b4" stroke="#0c0818" strokeOpacity="0.6" strokeWidth="1" />
      <circle cx="50" cy="10" r="7" fill={`url(#${p}-tampa)`} stroke="#0c0818" strokeOpacity="0.6" strokeWidth="1" />
      <circle cx="47.5" cy="7.5" r="1.8" fill="#fff" fillOpacity="0.8" />
    </>
  ),
  caos: (p) => (
    <>
      <defs>
        <clipPath id={`${p}-corpo`}>
          <path d="M39 30 V40 C19 46 12 68 13 90 C14 118 30 130 50 130 C70 130 86 118 87 90 C88 68 81 46 61 40 V30 Z" />
        </clipPath>
        <linearGradient id={`${p}-liquido`} gradientUnits="userSpaceOnUse" x1="0" y1="58" x2="0" y2="130">
          <stop offset="0" stopColor="#3a1763" />
          <stop offset="0.15" stopColor="#110820" />
          <stop offset="1" stopColor="#040208" />
        </linearGradient>
        <radialGradient id={`${p}-brilho`}>
          <stop offset="0" stopColor="#a855ff" stopOpacity="0.85" />
          <stop offset="0.6" stopColor="#7c2df0" stopOpacity="0.3" />
          <stop offset="1" stopColor="#7c2df0" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${p}-volume`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#b57bff" stopOpacity="0.35" />
          <stop offset="0.12" stopColor="#b57bff" stopOpacity="0" />
          <stop offset="0.88" stopColor="#b57bff" stopOpacity="0" />
          <stop offset="1" stopColor="#b57bff" stopOpacity="0.25" />
        </linearGradient>
        <linearGradient id={`${p}-vidro`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0.18" />
          <stop offset="0.2" stopColor="#fff" stopOpacity="0.04" />
          <stop offset="0.75" stopColor="#fff" stopOpacity="0.02" />
          <stop offset="0.92" stopColor="#fff" stopOpacity="0.1" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.03" />
        </linearGradient>
      </defs>
      <ellipse cx="50" cy="132" rx="40" ry="5" fill="#8b3dff" opacity="0.38" />
      <ellipse cx="50" cy="131" rx="30" ry="2.6" fill="#000" opacity="0.5" />
      <g clipPath={`url(#${p}-corpo)`}>
        <rect x="0" y="0" width="100" height="140" fill="#140c24" opacity="0.32" />
        {/* filetes de gosma descendo devagar pela parede de dentro (viscosidade) */}
        <g fill="#160a28" stroke="#c9a0ff" strokeOpacity="0.7" strokeWidth="1">
          <g transform="translate(50 42)">
            <g className="frasco-marca" style={{ '--r': '24px', animationDelay: '-1s' } as CSSProperties}>
              <path className="frasco-gota" style={{ animationDelay: '-2s' } as CSSProperties} d="M-2.4 0 H2.4 V18 A2.4 2.4 0 0 1 -2.4 18 Z" />
            </g>
          </g>
          <g transform="translate(50 42)">
            <g className="frasco-marca" style={{ '--r': '24px', animationDelay: '-4.6s' } as CSSProperties}>
              <path className="frasco-gota" style={{ animationDelay: '-6s' } as CSSProperties} d="M-2 0 H2 V14 A2 2 0 0 1 -2 14 Z" />
            </g>
          </g>
          <g transform="translate(50 42)">
            <g className="frasco-marca" style={{ '--r': '24px', animationDelay: '-6.6s' } as CSSProperties}>
              <path className="frasco-gota" style={{ animationDelay: '-0.5s' } as CSSProperties} d="M-2.8 0 H2.8 V20 A2.8 2.8 0 0 1 -2.8 20 Z" />
            </g>
          </g>
        </g>
        <path d="M24 46 Q34 41 50 40.5 Q66 41 76 46 V49 H24 Z" fill="#0b0614" opacity="0.75" />
        <path
          className="frasco-onda"
          style={{ '--onda': '-40px' } as CSSProperties}
          fill="#2a1046"
          d="M-80 60 q10 -2.4 20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 V140 H-80 Z"
        />
        <path
          className="frasco-onda"
          style={{ '--onda': '50px' } as CSSProperties}
          fill={`url(#${p}-liquido)`}
          d="M-100 63 q12.5 -3 25 0 t25 0 t25 0 t25 0 t25 0 t25 0 t25 0 t25 0 t25 0 t25 0 t25 0 V140 H-100 Z"
        />
        <ellipse className="frasco-pulso" cx="50" cy="120" rx="38" ry="18" fill={`url(#${p}-brilho)`} />
        {/* lampejo roxo na gosma, gira com o frasco */}
        <path
          className="frasco-marca"
          style={{ '--r': '28px' } as CSSProperties}
          fill="none"
          stroke="#c084ff"
          strokeOpacity="0.7"
          strokeWidth="2"
          strokeLinecap="round"
          d="M42 70 C46 76 54 76 58 82 C61 87 57 93 52 96"
        />
        <path
          className="frasco-marca-verso"
          style={{ '--r': '28px' } as CSSProperties}
          fill="none"
          stroke="#9b5cff"
          strokeOpacity="0.55"
          strokeWidth="1.6"
          strokeLinecap="round"
          d="M46 78 C52 80 55 86 52 92"
        />
        {/* bolha que incha e estoura devagar */}
        <circle className="frasco-borbulha" cx="59" cy="62" r="4.6" fill="#1d0c33" stroke="#b57bff" strokeOpacity="0.7" strokeWidth="0.8" />
        <rect x="0" y="0" width="100" height="140" fill={`url(#${p}-volume)`} />
      </g>
      <path d="M39 30 V40 C19 46 12 68 13 90 C14 118 30 130 50 130 C70 130 86 118 87 90 C88 68 81 46 61 40 V30 Z" fill={`url(#${p}-vidro)`} />
      <g className="frasco-reflexo" fill="none" stroke="#fff" strokeLinecap="round">
        <path d="M22 70 C19 82 20 97 25 110" strokeWidth="3" strokeOpacity="0.4" />
        <circle cx="28" cy="60" r="1.4" fill="#fff" fillOpacity="0.55" stroke="none" />
      </g>
      <path
        d="M39 30 V40 C19 46 12 68 13 90 C14 118 30 130 50 130 C70 130 86 118 87 90 C88 68 81 46 61 40 V30 Z"
        fill="none"
        stroke="#0c0818"
        strokeOpacity="0.7"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path
        d="M39 30 V40 C19 46 12 68 13 90 C14 118 30 130 50 130 C70 130 86 118 87 90 C88 68 81 46 61 40 V30 Z"
        fill="none"
        stroke="#e6d6ff"
        strokeOpacity="0.55"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <rect x="34" y="25" width="32" height="7" rx="3.5" fill="#e6d6ff" fillOpacity="0.25" stroke="#0c0818" strokeOpacity="0.6" strokeWidth="1" />
      {/* gosma que transborda pela boca (incha devagar) */}
      <path
        className="frasco-gosma"
        d="M32.5 30 C31 26 34 23 38 23 C38 18 44 16 48 18 C51 14 58 15 60 19 C64 19 68 23 67 27 C68.5 29 67.5 31.5 65.5 31 C64 31 63.5 29 63 29 H37 C36.5 31 33.5 32 32.5 30 Z"
        fill="#0b0614"
        stroke="#a855ff"
        strokeOpacity="0.8"
        strokeWidth="1"
      />
      <path className="frasco-gosma" d="M40 22.5 C42 20 45 19 48 20" fill="none" stroke="#d4b0ff" strokeOpacity="0.8" strokeWidth="1.4" strokeLinecap="round" />
      {/* gotas grossas escorrendo por fora do gargalo: quatro, a 90° uma da outra, cada uma numa fase do escorrimento,
           então sempre há gota de frente escorrendo. Giram com o frasco. */}
      <g transform="translate(50 30)">
        <g className="frasco-marca" style={{ '--r': '14px', animationDelay: '0s' } as CSSProperties}>
          <g className="frasco-gota" style={{ animationDelay: '0s' } as CSSProperties}>
            <path
              d="M-2.42 0 H2.42 V19.6 C2.42 22.2 4.4 21.4 4.4 24 A4.4 4.4 0 0 1 -4.4 24 C-4.4 21.4 -2.42 22.2 -2.42 19.6 Z"
              fill="#160a28"
              stroke="#c9a0ff"
              strokeWidth="1.5"
            />
            <path d="M-1.1 1.5 V20" stroke="#f3e8ff" strokeOpacity="0.9" strokeWidth="1.4" strokeLinecap="round" />
            <circle cx="-1.8" cy="24.4" r="1.4" fill="#f3e8ff" fillOpacity="0.85" />
          </g>
          <g className="frasco-pingo" style={{ animationDelay: '0s' } as CSSProperties}>
            <circle cx="0" cy="31.4" r="4.4" fill="#160a28" stroke="#c9a0ff" strokeWidth="1.5" />
            <circle cx="-1.5" cy="29.9" r="1.3" fill="#f3e8ff" fillOpacity="0.85" />
          </g>
        </g>
        <g className="frasco-marca frasco-gota-extra" style={{ '--r': '14px', animationDelay: '-2s' } as CSSProperties}>
          <g className="frasco-gota" style={{ animationDelay: '-2s' } as CSSProperties}>
            <path
              d="M-2.86 0 H2.86 V24.8 C2.86 27.9 5.2 26.9 5.2 30 A5.2 5.2 0 0 1 -5.2 30 C-5.2 26.9 -2.86 27.9 -2.86 24.8 Z"
              fill="#160a28"
              stroke="#c9a0ff"
              strokeWidth="1.5"
            />
            <path d="M-1.3 1.5 V26" stroke="#f3e8ff" strokeOpacity="0.9" strokeWidth="1.4" strokeLinecap="round" />
            <circle cx="-2.1" cy="30.5" r="1.7" fill="#f3e8ff" fillOpacity="0.85" />
          </g>
          <g className="frasco-pingo" style={{ animationDelay: '-2s' } as CSSProperties}>
            <circle cx="0" cy="38.2" r="5.2" fill="#160a28" stroke="#c9a0ff" strokeWidth="1.5" />
            <circle cx="-1.8" cy="36.4" r="1.6" fill="#f3e8ff" fillOpacity="0.85" />
          </g>
        </g>
        <g className="frasco-marca frasco-gota-extra" style={{ '--r': '14px', animationDelay: '-4s' } as CSSProperties}>
          <g className="frasco-gota" style={{ animationDelay: '-4s' } as CSSProperties}>
            <path
              d="M-2.09 0 H2.09 V14.2 C2.09 16.5 3.8 15.7 3.8 18 A3.8 3.8 0 0 1 -3.8 18 C-3.8 15.7 -2.09 16.5 -2.09 14.2 Z"
              fill="#160a28"
              stroke="#c9a0ff"
              strokeWidth="1.5"
            />
            <path d="M-0.94 1.5 V14" stroke="#f3e8ff" strokeOpacity="0.9" strokeWidth="1.4" strokeLinecap="round" />
            <circle cx="-1.5" cy="18.4" r="1.2" fill="#f3e8ff" fillOpacity="0.85" />
          </g>
          <g className="frasco-pingo" style={{ animationDelay: '-4s' } as CSSProperties}>
            <circle cx="0" cy="24.8" r="3.8" fill="#160a28" stroke="#c9a0ff" strokeWidth="1.5" />
            <circle cx="-1.3" cy="23.5" r="1.1" fill="#f3e8ff" fillOpacity="0.85" />
          </g>
        </g>
        <g className="frasco-marca frasco-gota-extra" style={{ '--r': '14px', animationDelay: '-6s' } as CSSProperties}>
          <g className="frasco-gota" style={{ animationDelay: '-6s' } as CSSProperties}>
            <path
              d="M-2.64 0 H2.64 V22.2 C2.64 25.1 4.8 24.1 4.8 27 A4.8 4.8 0 0 1 -4.8 27 C-4.8 24.1 -2.64 25.1 -2.64 22.2 Z"
              fill="#160a28"
              stroke="#c9a0ff"
              strokeWidth="1.5"
            />
            <path d="M-1.2 1.5 V23" stroke="#f3e8ff" strokeOpacity="0.9" strokeWidth="1.4" strokeLinecap="round" />
            <circle cx="-1.9" cy="27.5" r="1.5" fill="#f3e8ff" fillOpacity="0.85" />
          </g>
          <g className="frasco-pingo" style={{ animationDelay: '-6s' } as CSSProperties}>
            <circle cx="0" cy="34.8" r="4.8" fill="#160a28" stroke="#c9a0ff" strokeWidth="1.5" />
            <circle cx="-1.7" cy="33.1" r="1.4" fill="#f3e8ff" fillOpacity="0.85" />
          </g>
        </g>
      </g>
    </>
  ),
  escudo: (p) => (
    <>
      <defs>
        <clipPath id={`${p}-corpo`}>
          <path d="M25 38 H75 Q82 38 82 45 V78 C82 102 68 119 50 130 C32 119 18 102 18 78 V45 Q18 38 25 38 Z" />
        </clipPath>
        <linearGradient id={`${p}-liquido`} gradientUnits="userSpaceOnUse" x1="0" y1="52" x2="0" y2="130">
          <stop offset="0" stopColor="#d4e6ff" />
          <stop offset="0.18" stopColor="#86b6ff" />
          <stop offset="0.5" stopColor="#3f7ee8" />
          <stop offset="0.8" stopColor="#1d4fb8" />
          <stop offset="1" stopColor="#0f2d73" />
        </linearGradient>
        {/* metal escovado: faixas claras e escuras na horizontal */}
        <linearGradient id={`${p}-metal`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#001433" stopOpacity="0.35" />
          <stop offset="0.22" stopColor="#fff" stopOpacity="0.22" />
          <stop offset="0.38" stopColor="#001433" stopOpacity="0.1" />
          <stop offset="0.6" stopColor="#fff" stopOpacity="0.12" />
          <stop offset="0.82" stopColor="#001433" stopOpacity="0.25" />
          <stop offset="1" stopColor="#001433" stopOpacity="0.45" />
        </linearGradient>
        <linearGradient id={`${p}-varre`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.75" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${p}-tampa`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#9aa6bb" />
          <stop offset="0.3" stopColor="#f1f5fc" />
          <stop offset="0.65" stopColor="#8794ab" />
          <stop offset="1" stopColor="#454f63" />
        </linearGradient>
        <linearGradient id={`${p}-vidro`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0.22" />
          <stop offset="0.2" stopColor="#fff" stopOpacity="0.05" />
          <stop offset="0.75" stopColor="#fff" stopOpacity="0.02" />
          <stop offset="0.92" stopColor="#fff" stopOpacity="0.12" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.04" />
        </linearGradient>
      </defs>
      <ellipse cx="50" cy="132" rx="32" ry="4.5" fill="#4d8dff" opacity="0.3" />
      <ellipse cx="50" cy="131" rx="18" ry="2.4" fill="#000" opacity="0.45" />
      <g className="frasco-achata">
        <path d="M25 38 H75 Q82 38 82 45 V78 C82 102 68 119 50 130 C32 119 18 102 18 78 V45 Q18 38 25 38 Z" fill="#140c24" opacity="0.32" />
        <g clipPath={`url(#${p}-corpo)`}>
          <path
            className="frasco-onda"
            style={{ '--onda': '-26px' } as CSSProperties}
            fill="#a9ccff"
            opacity="0.75"
            d="M-52 54 q6.5 -1.4 13 0 t13 0 t13 0 t13 0 t13 0 t13 0 t13 0 t13 0 t13 0 t13 0 t13 0 t13 0 t13 0 t13 0 t13 0 t13 0 V140 H-52 Z"
          />
          <path
            className="frasco-onda"
            style={{ '--onda': '32px' } as CSSProperties}
            fill={`url(#${p}-liquido)`}
            d="M-64 56 q8 -1.8 16 0 t16 0 t16 0 t16 0 t16 0 t16 0 t16 0 t16 0 t16 0 t16 0 t16 0 t16 0 t16 0 t16 0 V140 H-64 Z"
          />
          <rect x="0" y="0" width="100" height="140" fill={`url(#${p}-metal)`} />
          {/* brasão no vidro: só aparece de frente */}
          <g className="frasco-frente" fill="none" stroke="#eef5ff" strokeLinejoin="round">
            <path d="M36 66 H64 V82 C64 94 57 102 50 106 C43 102 36 94 36 82 Z" fill="#ffffff" fillOpacity="0.1" strokeOpacity="0.85" strokeWidth="2" />
            <path d="M43 80 L50 87 L57 80" strokeOpacity="0.85" strokeWidth="2.4" strokeLinecap="round" />
          </g>
          {/* o brilho de escudo passando */}
          <g transform="rotate(20 50 84)">
            <rect className="frasco-varre" x="-50" y="20" width="22" height="130" fill={`url(#${p}-varre)`} />
          </g>
          {/* quina: escurece quando o frasco está de lado */}
          <rect className="frasco-quina" x="0" y="0" width="100" height="140" fill="#06122e" />
        </g>
        <path d="M25 38 H75 Q82 38 82 45 V78 C82 102 68 119 50 130 C32 119 18 102 18 78 V45 Q18 38 25 38 Z" fill={`url(#${p}-vidro)`} />
        <g className="frasco-reflexo" fill="none" stroke="#fff" strokeLinecap="round">
          <path d="M23 50 V80 C23 92 27 100 33 108" strokeWidth="3" strokeOpacity="0.5" />
        </g>
        <path
          d="M25 38 H75 Q82 38 82 45 V78 C82 102 68 119 50 130 C32 119 18 102 18 78 V45 Q18 38 25 38 Z"
          fill="none"
          stroke="#0c0818"
          strokeOpacity="0.7"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path
          d="M25 38 H75 Q82 38 82 45 V78 C82 102 68 119 50 130 C32 119 18 102 18 78 V45 Q18 38 25 38 Z"
          fill="none"
          stroke="#e8f1ff"
          strokeOpacity="0.6"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      </g>
      {/* gargalo e tampa são redondos: não estreitam */}
      <rect x="44" y="26" width="12" height="13" fill="#dce9ff" fillOpacity="0.25" stroke="#0c0818" strokeOpacity="0.6" strokeWidth="1" />
      <path d="M44.8 27 H55.2 V38.5 H44.8 Z" fill="none" stroke="#fff" strokeOpacity="0.5" strokeWidth="0.8" />
      <rect x="40.5" y="12" width="19" height="15" rx="2.5" fill={`url(#${p}-tampa)`} stroke="#0c0818" strokeOpacity="0.65" strokeWidth="1" />
      <g fill="none" stroke="#2c3446" strokeOpacity="0.55" strokeWidth="1" strokeLinecap="round">
        <path className="frasco-marca" style={{ '--r': '8px' } as CSSProperties} d="M50 14 V25" />
        <path className="frasco-marca" style={{ '--r': '8px', animationDelay: '-2.67s' } as CSSProperties} d="M50 14 V25" />
        <path className="frasco-marca" style={{ '--r': '8px', animationDelay: '-5.33s' } as CSSProperties} d="M50 14 V25" />
      </g>
    </>
  ),
  roubada: (p) => (
    <>
      <defs>
        <clipPath id={`${p}-corpo`}>
          <path d="M38 18 Q43 28 44 36 C22 46 12 74 15 100 C18 124 34 130 50 130 C66 130 82 124 85 100 C88 74 78 46 56 36 Q57 28 62 18 Z" />
        </clipPath>
        <linearGradient id={`${p}-liquido`} gradientUnits="userSpaceOnUse" x1="0" y1="54" x2="0" y2="130">
          <stop offset="0" stopColor="#8d52d6" />
          <stop offset="0.25" stopColor="#5b1f8f" />
          <stop offset="0.65" stopColor="#3b0f5c" />
          <stop offset="1" stopColor="#1c0630" />
        </linearGradient>
        <radialGradient id={`${p}-fumaca`}>
          <stop offset="0" stopColor="#d8c8f0" stopOpacity="0.85" />
          <stop offset="0.6" stopColor="#a892cc" stopOpacity="0.4" />
          <stop offset="1" stopColor="#a892cc" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${p}-moeda`} cx="0.35" cy="0.35" r="0.75">
          <stop offset="0" stopColor="#fff1a8" />
          <stop offset="0.5" stopColor="#f2b632" />
          <stop offset="1" stopColor="#a8680c" />
        </radialGradient>
        <radialGradient id={`${p}-volume`} cx="0.42" cy="0.42" r="0.62">
          <stop offset="0.5" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#0a0014" stopOpacity="0.55" />
        </radialGradient>
        <linearGradient id={`${p}-vidro`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0.22" />
          <stop offset="0.2" stopColor="#fff" stopOpacity="0.05" />
          <stop offset="0.75" stopColor="#fff" stopOpacity="0.02" />
          <stop offset="0.92" stopColor="#fff" stopOpacity="0.12" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.04" />
        </linearGradient>
      </defs>
      <ellipse cx="50" cy="132" rx="36" ry="4.5" fill="#7b3fc4" opacity="0.32" />
      <ellipse cx="50" cy="131" rx="28" ry="2.6" fill="#000" opacity="0.45" />
      <path
        d="M38 18 Q43 28 44 36 C22 46 12 74 15 100 C18 124 34 130 50 130 C66 130 82 124 85 100 C88 74 78 46 56 36 Q57 28 62 18 Z"
        fill="#140c24"
        opacity="0.32"
      />
      <g clipPath={`url(#${p}-corpo)`}>
        <path
          className="frasco-onda"
          style={{ '--onda': '-24px' } as CSSProperties}
          fill="#9a6ad8"
          opacity="0.6"
          d="M-48 54 q6 -1.6 12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 V140 H-48 Z"
        />
        <path
          className="frasco-onda"
          style={{ '--onda': '28px' } as CSSProperties}
          fill={`url(#${p}-liquido)`}
          d="M-56 57 q7 -2 14 0 t14 0 t14 0 t14 0 t14 0 t14 0 t14 0 t14 0 t14 0 t14 0 t14 0 t14 0 t14 0 t14 0 t14 0 V140 H-56 Z"
        />
        {/* a moeda (com a estrela da loja): aparece, gira e some num estalo */}
        <g transform="translate(50 98)">
          <g className="frasco-moeda">
            <g className="frasco-moeda-giro">
              <circle r="9" fill={`url(#${p}-moeda)`} stroke="#6b4206" strokeWidth="1.2" />
              <circle r="6.6" fill="none" stroke="#a8680c" strokeOpacity="0.7" strokeWidth="0.8" />
              <polygon
                points="0,-5 1.1,-1.5 4.8,-1.5 1.8,0.7 2.9,4.1 0,2 -2.9,4.1 -1.8,0.7 -4.8,-1.5 -1.1,-1.5"
                fill="#fff6cc"
                stroke="#a8680c"
                strokeWidth="0.5"
              />
            </g>
          </g>
          <g className="frasco-estalo" fill="#fff1a8">
            <circle cx="0" cy="-12" r="1.4" />
            <circle cx="11" cy="-4" r="1.2" />
            <circle cx="8" cy="9" r="1" />
            <circle cx="-8" cy="9" r="1.2" />
            <circle cx="-11" cy="-4" r="1" />
          </g>
        </g>
        <rect x="0" y="0" width="100" height="140" fill={`url(#${p}-volume)`} />
        {/* marca no vidro: a máscara do larápio na frente, dois pontos atrás */}
        <path
          className="frasco-marca"
          style={{ '--r': '30px' } as CSSProperties}
          fill="#120020"
          fillOpacity="0.55"
          fillRule="evenodd"
          stroke="#eadcff"
          strokeOpacity="0.7"
          strokeWidth="1"
          d="M36 72 Q43 67.5 50 71 Q57 67.5 64 72 Q66 80 58 81 Q53 81 50 77 Q47 81 42 81 Q34 80 36 72 Z M40 75 a3.2 2.2 0 1 0 6.4 0 a3.2 2.2 0 1 0 -6.4 0 Z M53.6 75 a3.2 2.2 0 1 0 6.4 0 a3.2 2.2 0 1 0 -6.4 0 Z"
        />
        <g className="frasco-marca-verso" style={{ '--r': '30px' } as CSSProperties} fill="#eadcff" fillOpacity="0.55">
          <circle cx="46" cy="75" r="1.4" />
          <circle cx="54" cy="75" r="1.4" />
        </g>
      </g>
      <path
        d="M38 18 Q43 28 44 36 C22 46 12 74 15 100 C18 124 34 130 50 130 C66 130 82 124 85 100 C88 74 78 46 56 36 Q57 28 62 18 Z"
        fill={`url(#${p}-vidro)`}
      />
      <g className="frasco-reflexo" fill="none" stroke="#fff" strokeLinecap="round">
        <path d="M24 76 C20 88 21 102 27 112" strokeWidth="3" strokeOpacity="0.5" />
        <circle cx="31" cy="62" r="1.4" fill="#fff" fillOpacity="0.55" stroke="none" />
      </g>
      <path
        d="M38 18 Q43 28 44 36 C22 46 12 74 15 100 C18 124 34 130 50 130 C66 130 82 124 85 100 C88 74 78 46 56 36 Q57 28 62 18 Z"
        fill="none"
        stroke="#0c0818"
        strokeOpacity="0.7"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path
        d="M38 18 Q43 28 44 36 C22 46 12 74 15 100 C18 124 34 130 50 130 C66 130 82 124 85 100 C88 74 78 46 56 36 Q57 28 62 18 Z"
        fill="none"
        stroke="#efe4ff"
        strokeOpacity="0.55"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      {/* boca aberta */}
      <ellipse cx="50" cy="18" rx="12" ry="2.6" fill="#1c0630" stroke="#0c0818" strokeOpacity="0.7" strokeWidth="1" />
      <ellipse cx="50" cy="18" rx="12" ry="2.6" fill="none" stroke="#efe4ff" strokeOpacity="0.5" strokeWidth="0.8" />
      {/* cordão dourado */}
      <g fill="none" stroke="#e0aa3e" strokeWidth="2.4" strokeLinecap="round">
        <path d="M43 36.5 Q50 40 57 36.5" stroke="#6b4206" strokeWidth="4" />
        <path d="M43 36.5 Q50 40 57 36.5" />
        <path d="M55 38 q4 5 2 11" strokeWidth="1.6" />
        <path d="M56.5 37.5 q7 3 7.5 9" strokeWidth="1.6" />
      </g>
      <circle cx="57" cy="49" r="1.6" fill="#e0aa3e" />
      <circle cx="64" cy="46.5" r="1.6" fill="#e0aa3e" />
      {/* fumaça saindo da boca */}
      <g transform="translate(50 14)">
        <circle className="frasco-fumaca" style={{ '--dx': '-7px' } as CSSProperties} r="7.5" fill={`url(#${p}-fumaca)`} />
        <circle className="frasco-fumaca" style={{ '--dx': '6px', animationDelay: '-1.33s' } as CSSProperties} r="8" fill={`url(#${p}-fumaca)`} />
        <circle className="frasco-fumaca" style={{ '--dx': '-1px', animationDelay: '-2.67s' } as CSSProperties} r="7" fill={`url(#${p}-fumaca)`} />
      </g>
    </>
  ),
};
