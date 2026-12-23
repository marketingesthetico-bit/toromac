import { BadgeCheck } from 'lucide-react';

/**
 * Etiqueta destacada de marca ("Marca Marobera"). Solo se muestra en los
 * productos con campo `brand` (recambios y consumibles).
 */
export default function BrandTag({ brand, lang = 'es', size = 'md', className = '' }) {
  if (!brand) return null;
  const sizes = {
    sm: 'gap-1 px-2 py-1 text-[11px]',
    md: 'gap-1.5 px-3 py-1.5 text-[13px]',
  };
  return (
    <span
      className={`inline-flex w-fit items-center whitespace-nowrap rounded-md bg-toro-blue font-heading font-bold leading-none text-white ${sizes[size]} ${className}`}
    >
      <BadgeCheck className={size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'} aria-hidden />
      {lang === 'en' ? `${brand} brand` : `Marca ${brand}`}
    </span>
  );
}
