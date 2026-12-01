export const SITE = {
  name: 'Page Speed Check',
  origin: 'https://pagespeed.vivekbhange.tech',
  repo: 'https://github.com/vivekbhange-hub/pagespeed',
  author: 'Vivek Bhange',
  authorUrl: 'https://vivekbhange.tech',
  hub: 'https://vivekbhange.tech/tools/',
  company: { name: 'Logic & Loop', url: 'https://logicandloop.vivekbhange.tech' },
  updated: '2026-12-01',
};

export const NAV = [
  ['/', 'Check a page'],
  ['/compare/', 'Compare'],
  ['/core-web-vitals/', 'Core Web Vitals'],
];

export const HOME_FAQ = [
  { q: 'Where do the results come from?', a: 'Each test runs on Google\'s PageSpeed Insights API, which loads the page in Lighthouse on Google\'s servers. Where Google has enough visits recorded in the Chrome UX Report, you also see how real visitors experienced the page over the last 28 days. This site is not made by or affiliated with Google.' },
  { q: 'Why do my scores change between tests?', a: 'Lab tests load the page once, on a simulated mid-range phone or a desktop, and network and server timing vary from run to run. A few points either way is normal. The real-user Core Web Vitals change slowly because they cover 28 days of visits.' },
  { q: 'What is a good score?', a: '90 to 100 is good, 50 to 89 needs improvement and below 50 is poor. For search rankings, Google looks at the real-user Core Web Vitals (LCP, INP and CLS) rather than the lab score.' },
  { q: 'Is the address I test stored?', a: 'No. The address is sent to Google\'s PageSpeed Insights API to run the test, and the result is cached for 10 minutes so repeat checks are fast. Nothing is logged or kept after that. Recent checks are remembered in your own browser only.' },
  { q: 'Can I add a speed badge to my README?', a: 'Yes. Use https://pagespeed.vivekbhange.tech/badge?url=YOUR-SITE as an image. It shows the mobile performance score and refreshes at most once an hour.' },
];
