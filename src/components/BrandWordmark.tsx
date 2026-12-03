interface BrandWordmarkProps {
  className?: string;
}

/**
 * Renderiza o nome oficial RW VAPER em caixa alta com a mesma tipografia,
 * inclinação e paleta metálica prata + vermelho da logomarca.
 */
export function BrandWordmark({ className = '' }: BrandWordmarkProps) {
  return (
    <span
      className={`inline-flex items-baseline gap-1.5 font-display font-extrabold italic uppercase tracking-tight whitespace-nowrap ${className}`}
    >
      <span className="bg-gradient-to-b from-white via-zinc-200 to-zinc-400 bg-clip-text text-transparent">
        RW
      </span>
      <span className="bg-gradient-to-b from-[#FF3B3B] via-[#DC2626] to-[#B91C1C] bg-clip-text text-transparent">
        VAPER
      </span>
    </span>
  );
}
