// Fotos subidas desde el panel. Cada foto tiene un id único e inmutable.
import { getImage } from '../server/shop/store.js';
import { handle } from '../server/shop/http.js';

export default function handler(req, res) {
  return handle(req, res, async () => {
    const img = await getImage(req.query?.id);
    if (!img) return res.status(404).json({ error: 'not-found' });
    res.setHeader('Content-Type', img.type);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=31536000, s-maxage=31536000, immutable');
    return res.status(200).send(img.bytes);
  });
}
