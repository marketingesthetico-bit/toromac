import { useState } from 'react';

// Las fotos de estudio propias (.webp, fondo #F4F4F6) se muestran enteras; el
// resto y las ambientadas llenan el marco.
const fit = (photo) => (photo.studio ? 'object-contain' : 'object-cover');

/**
 * Imagen principal de la ficha. Si el producto tiene `gallery`
 * ([{ src, thumb, alt: { es, en } }]) añade miniaturas para cambiar de foto;
 * `thumb` (224x168) evita descargar las fotos grandes hasta que se abren.
 * `imageWide` (4:3) sustituye aquí a la portada cuadrada cuando la máquina
 * llega al borde de la foto y al encajarla se vería cortada.
 */
export default function ProductGallery({ product, alt, lang }) {
  const [active, setActive] = useState(0);
  const photos = [
    product.imageWide
      ? { src: product.imageWide, alt }
      : { src: product.image, alt, studio: product.image.endsWith('.webp') },
    ...(product.gallery || []).map((g) => ({ src: g.src, thumb: g.thumb, alt: g.alt?.[lang] || g.alt?.es || alt })),
  ];
  const current = photos[active] || photos[0];

  return (
    <>
      <img
        src={current.src}
        alt={current.alt}
        width="1200"
        height="900"
        loading="eager"
        fetchpriority="high"
        className={`aspect-[4/3] w-full bg-toro-gray-cold ${fit(current)}`}
      />
      {photos.length > 1 && (
        <ul className="mt-4 flex flex-wrap gap-3">
          {photos.map((photo, i) => (
            <li key={photo.src}>
              <button
                type="button"
                onClick={() => setActive(i)}
                aria-pressed={i === active}
                aria-label={`${lang === 'en' ? 'Show photo' : 'Ver foto'} ${i + 1}: ${photo.alt}`}
                className={`block overflow-hidden border-2 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-toro-blue/40 ${
                  i === active ? 'border-toro-blue' : 'border-toro-black/10 hover:border-toro-black/30'
                }`}
              >
                <img
                  src={photo.thumb || photo.src}
                  alt=""
                  width="112"
                  height="84"
                  loading="lazy"
                  className={`h-[84px] w-28 bg-toro-gray-cold ${fit(photo)}`}
                />
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
