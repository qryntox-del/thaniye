const DOMAIN = 'https://www.thaniye.com';
const pages: Record<string, {title:string;description:string}> = {
  "/": {
    "title": "Thaniye | Mental Wellbeing, Financial Guidance & Lifestyle Support",
    "description": "Explore Thaniye’s online mental wellbeing, financial guidance and healthy living support. Find consultants and request support at your own pace."
  },
  "/services": {
    "title": "Our Services | Thaniye",
    "description": "Explore mental wellbeing, financial guidance and healthy living services. See available support areas and find the right consultant."
  },
  "/consultants": {
    "title": "Meet Our Consultants | Thaniye",
    "description": "Explore published consultant profiles, qualifications and areas of support, and request a session through Thaniye."
  }
};
export function applyPageMetadata(path: string) {
  const known = Object.hasOwn(pages, path);
  const page = known ? pages[path] : {title:'Page not found | Thaniye', description:'This page is unavailable.'};
  const setMeta = (name: string, value: string, property = false) => {
    const attr = property ? 'property' : 'name';
    let element = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${name}"]`);
    if (!element) { element = document.createElement('meta'); element.setAttribute(attr,name); document.head.appendChild(element); }
    element.content = value;
  };
  document.title = page.title;
  setMeta('description', page.description);
  setMeta('og:title', page.title, true);
  setMeta('og:description', page.description, true);
  const canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  const url = DOMAIN + (known ? path : '/');
  if (canonical) canonical.href = url;
  setMeta('og:url', url, true);
  if (!known) setMeta('robots','noindex, follow');
  else document.head.querySelector('meta[name="robots"]')?.remove();
}
