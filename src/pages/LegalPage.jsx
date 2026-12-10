import { Link } from 'react-router-dom';
import Container from '../components/ui/Container';
import PageSeo from '../components/seo/PageSeo';
import { ORG } from '../utils/schema';

// Paginas legales (aviso legal, privacidad, cookies) en ES y EN.
// Los datos identificativos salen de ORG (src/utils/schema.js): los campos
// vacios (NIF, domicilio) no se muestran hasta que Toromac los confirme.

const PATHS = {
  legal: { es: '/aviso-legal', en: '/en/legal' },
  privacy: { es: '/politica-privacidad', en: '/en/privacy' },
  cookies: { es: '/politica-cookies', en: '/en/cookies' },
};

function ownerLines(lang) {
  const a = ORG.address || {};
  const addr = [a.streetAddress, a.postalCode, a.addressLocality].filter(Boolean).join(', ');
  const es = lang === 'es';
  return [
    [es ? 'Titular' : 'Owner', `${ORG.legalName} (${ORG.name})`],
    ORG.taxId && [es ? 'NIF' : 'Tax ID', ORG.taxId],
    addr && [es ? 'Domicilio' : 'Registered address', addr],
    [es ? 'Correo electrónico' : 'Email', ORG.email],
    [es ? 'Sitio web' : 'Website', ORG.url],
  ].filter(Boolean);
}

const CONTENT = {
  legal: {
    es: {
      title: 'Aviso legal',
      sections: [
        ['Objeto', 'Este aviso regula el uso del sitio web toromac.com, en cumplimiento de la Ley 34/2002, de Servicios de la Sociedad de la Información y de Comercio Electrónico (LSSI-CE).'],
        ['Condiciones de uso', 'El acceso al sitio es gratuito. El usuario se compromete a hacer un uso adecuado de los contenidos y a no emplearlos para actividades ilícitas o contrarias a la buena fe.'],
        ['Propiedad intelectual e industrial', 'Los textos, imágenes, logotipos, diseño y código del sitio son titularidad del titular o de terceros que han autorizado su uso. Queda prohibida su reproducción, distribución o transformación sin autorización expresa.'],
        ['Responsabilidad', 'La información técnica del sitio tiene carácter orientativo. Las especificaciones definitivas de cada equipo se fijan en la propuesta técnica y el contrato correspondientes. El titular no responde de los daños derivados del uso de la información publicada ni de los contenidos de sitios enlazados.'],
        ['Legislación aplicable', 'Este aviso se rige por la legislación española. Para cualquier controversia, las partes se someten a los juzgados y tribunales que correspondan conforme a derecho.'],
      ],
    },
    en: {
      title: 'Legal notice',
      sections: [
        ['Purpose', 'This notice governs the use of the website toromac.com, in accordance with Spanish Law 34/2002 on Information Society Services and Electronic Commerce (LSSI-CE).'],
        ['Terms of use', 'Access to the site is free of charge. Users agree to make appropriate use of the content and not to use it for unlawful purposes or purposes contrary to good faith.'],
        ['Intellectual and industrial property', 'The texts, images, logos, design and code of this site belong to the owner or to third parties who have authorised their use. Reproduction, distribution or transformation without express permission is prohibited.'],
        ['Liability', 'Technical information on this site is for guidance only. Final specifications for each unit are set in the corresponding technical proposal and contract. The owner is not liable for damages arising from the use of the published information or from the content of linked sites.'],
        ['Governing law', 'This notice is governed by Spanish law. Any dispute shall be submitted to the competent courts in accordance with the law.'],
      ],
    },
  },
  privacy: {
    es: {
      title: 'Política de privacidad',
      sections: [
        ['Responsable del tratamiento', 'El responsable de los datos personales recogidos en este sitio es el titular indicado al pie de esta página.'],
        ['Datos que tratamos', 'Los que el usuario facilita en los formularios de contacto y de solicitud de presupuesto: nombre, empresa, correo electrónico, teléfono, país y el contenido del mensaje o de la solicitud.'],
        ['Finalidad', 'Responder a la consulta y, en su caso, elaborar y enviar la propuesta técnica y económica solicitada, así como el seguimiento comercial de dicha solicitud.'],
        ['Legitimación', 'El consentimiento del usuario, otorgado al marcar la casilla de aceptación, y la aplicación de medidas precontractuales a petición del interesado (art. 6.1.a y 6.1.b del RGPD).'],
        ['Conservación', 'Los datos se conservan mientras dure la relación comercial y, después, durante los plazos legales de prescripción de responsabilidades.'],
        ['Destinatarios', 'No se ceden datos a terceros salvo obligación legal. El envío de los formularios se gestiona a través de proveedores de correo electrónico y alojamiento que actúan como encargados del tratamiento con las garantías exigidas por el RGPD.'],
        ['Derechos', 'El usuario puede ejercer sus derechos de acceso, rectificación, supresión, oposición, limitación y portabilidad escribiendo al correo electrónico indicado al pie, así como presentar una reclamación ante la Agencia Española de Protección de Datos (aepd.es).'],
      ],
    },
    en: {
      title: 'Privacy policy',
      sections: [
        ['Data controller', 'The controller of the personal data collected on this site is the owner shown at the foot of this page.'],
        ['Data we process', 'The data users provide in the contact and quote request forms: name, company, email address, phone number, country and the content of the message or request.'],
        ['Purpose', 'To answer the enquiry and, where applicable, to prepare and send the requested technical and commercial proposal, and to follow up on that request.'],
        ['Legal basis', 'The user’s consent, given by ticking the acceptance box, and the performance of pre-contractual steps at the data subject’s request (Art. 6.1.a and 6.1.b GDPR).'],
        ['Retention', 'Data is kept for as long as the business relationship lasts and, afterwards, for the statutory limitation periods.'],
        ['Recipients', 'Data is not disclosed to third parties unless required by law. Form submissions are handled by email and hosting providers acting as data processors with the safeguards required by the GDPR.'],
        ['Your rights', 'Users may exercise their rights of access, rectification, erasure, objection, restriction and portability by writing to the email address shown below, and may lodge a complaint with the Spanish Data Protection Agency (aepd.es).'],
      ],
    },
  },
  cookies: {
    es: {
      title: 'Política de cookies',
      sections: [
        ['Qué son las cookies', 'Archivos que el sitio almacena en el navegador del usuario para recordar información sobre su visita.'],
        ['Cookies que utiliza este sitio', 'Técnicas (no requieren consentimiento): la elección sobre cookies se guarda en el almacenamiento local del navegador (clave «toromac-consent») durante 12 meses. El idioma se determina por la URL. Analíticas (solo con consentimiento): Google Analytics 4 (Google Ireland Ltd.) instala las cookies _ga y _ga_* (hasta 2 años) para medir de forma agregada las páginas visitadas y el origen de las visitas, con la IP anonimizada. Si no se aceptan, Google Analytics no se carga.'],
        ['Cómo gestionarlas', 'El usuario puede aceptar, rechazar o cambiar su elección en cualquier momento desde el enlace «Configurar cookies» del pie de página. Al retirar el consentimiento se eliminan las cookies de analítica. También puede bloquearlas o eliminarlas desde la configuración del navegador.'],
      ],
    },
    en: {
      title: 'Cookie policy',
      sections: [
        ['What cookies are', 'Files the site stores in the user’s browser to remember information about the visit.'],
        ['Cookies used by this site', 'Technical (no consent required): your cookie choice is stored in the browser’s local storage (key “toromac-consent”) for 12 months. The language is determined by the URL. Analytics (consent only): Google Analytics 4 (Google Ireland Ltd.) sets the _ga and _ga_* cookies (up to 2 years) to measure pages visited and traffic sources in aggregate, with IP anonymisation. If not accepted, Google Analytics is not loaded.'],
        ['How to manage them', 'Users can accept, reject or change their choice at any time through the “Cookie settings” link in the footer. Withdrawing consent deletes the analytics cookies. Cookies can also be blocked or deleted in the browser settings.'],
      ],
    },
  },
};

export const LEGAL_ROUTES = Object.entries(PATHS).flatMap(([doc, p]) => [
  { doc, lang: 'es', path: p.es },
  { doc, lang: 'en', path: p.en },
]);

export default function LegalPage({ doc, lang }) {
  const c = CONTENT[doc][lang];
  const es = lang === 'es';
  return (
    <section className="bg-white">
      <PageSeo
        title={`${c.title} | Toromac`}
        alternates={PATHS[doc]}
        noindex
      />
      <Container className="py-16 lg:py-24">
        <div className="max-w-3xl">
          <h1 className="font-heading text-3xl lg:text-5xl font-extrabold leading-tight mb-10">{c.title}</h1>
          {c.sections.map(([h, p]) => (
            <div key={h} className="mb-8">
              <h2 className="text-lg font-bold mb-2">{h}</h2>
              <p className="text-toro-gray-mid leading-relaxed">{p}</p>
            </div>
          ))}
          <dl className="mt-12 rounded-xl border border-toro-black/10 bg-toro-gray-cold/50 p-6 grid gap-2 text-sm">
            {ownerLines(lang).map(([k, v]) => (
              <div key={k} className="grid grid-cols-[10rem_1fr] gap-3">
                <dt className="text-toro-gray-mid">{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-8 text-sm">
            <Link to={es ? '/contacto' : '/en/contact'} className="underline hover:text-toro-blue">
              {es ? 'Contactar con Toromac' : 'Contact Toromac'}
            </Link>
          </p>
        </div>
      </Container>
    </section>
  );
}
