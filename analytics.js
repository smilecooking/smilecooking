/* Production only. Review/local traffic never enters the existing GA4 property. */
(() => {
  'use strict';
  const cfg = window.SMILE_SITE_CONFIG || {};
  const allowedHosts = ['smilecooking.jp', 'www.smilecooking.jp'];
  if (!cfg.analyticsEnabled || !allowedHosts.includes(location.hostname) || window.self !== window.top) return;
  if (!/^G-[A-Z0-9]+$/.test(cfg.ga4MeasurementId || '') || window.__smileAnalyticsStarted) return;
  if (window['ga-disable-' + cfg.ga4MeasurementId]) return;
  window.__smileAnalyticsStarted = true;
  // Keep standard campaign attribution, never forward arbitrary form/query values.
  const pageURL = new URL(location.origin + location.pathname);
  const incoming = new URLSearchParams(location.search);
  for (const key of ['utm_source','utm_medium','utm_campaign','utm_content','utm_term','gclid','gbraid','wbraid']) {
    const value = incoming.get(key);
    if (value && /^[A-Za-z0-9_.~-]{1,150}$/.test(value)) pageURL.searchParams.set(key, value);
  }
  let referrer = '';
  try { if (document.referrer) { const url = new URL(document.referrer); referrer = url.origin + url.pathname; } } catch (_) {}
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  window.gtag('config', cfg.ga4MeasurementId, {
    send_page_view: false, page_location: pageURL.href, page_referrer: referrer,
    allow_google_signals: false, allow_ad_personalization_signals: false
  });
  const common = { page_location: pageURL.href, page_referrer: referrer };
  const send = (name, values = {}) => window.gtag('event', name, { ...common, ...values });
  send('page_view', { page_title: document.title });
  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(cfg.ga4MeasurementId);
  document.head.appendChild(script);
  const normalize = path => path.replace(/\/index\.html$/, '/');
  const lessonOf = path => ({ '/lessons/club/':'club','/lessons/events/':'events','/trial/':'trial', '/lessons/oyako/':'oyako', '/lessons/shogakusei/':'shogakusei', '/lessons/oyatsu/':'oyatsu' }[normalize(path)] || '');
  const cleanToken = value => /^[a-z0-9_/-]{1,60}$/i.test(value || '') ? value : 'other';
  // Delegation covers links added by the lesson finder after page load too.
  document.addEventListener('click', event => {
    const link = event.target.closest?.('a[href]');
    if (!link) return;
    let url; try { url = new URL(link.href, location.href); } catch (_) { return; }
    let position = link.dataset.location;
    if (!position) position = link.closest('.finder-result') ? 'lesson_finder' : link.closest('header') ? 'header' : link.closest('footer') ? 'footer' : 'body';
    const page = normalize(location.pathname);
    const dest = normalize(url.pathname);
    const isLocal = url.origin === location.origin;
    const lesson = (isLocal && lessonOf(dest)) || lessonOf(page) || 'all';
    const values = { cta_location: cleanToken(position), lesson };
    if (url.hostname === 'lin.ee' && url.pathname === '/vgqcSd6') {
      const cta = values.cta_location;
      const placement = link.closest('header') ? 'header' : link.closest('footer') ? 'footer' :
        link.closest('.dock') ? 'sticky' : link.closest('.final') ? 'end' : 'body';
      const lesson_type = ({parent_trial:'oyako',school_trial:'shogakusei'})[cta] || lesson;
      const intent = ['member','footer'].includes(cta) ? 'member' :
        /^(hero|header|trial_hero|trial_seven|trial_intro|trial_final|home_final|mobile_fixed|detail_final|parent_trial|school_trial|guide_start|catalog)$/.test(cta) ? 'trial' :
        /consult|help|options|contact|cancel|policy|parking|access/.test(cta) ? 'consult' : 'information';
      send('line_cta_click', { ...values, page_path:page, cta_id:cta, placement, lesson_type, intent });
    }
    else if (url.hostname === 'www.instagram.com' || url.hostname === 'instagram.com') send('instagram_click', values);
    else if (isLocal && dest === '/trial/' && page !== dest) send('trial_guide_click', values);
    else if (isLocal && dest === '/first-time/' && page !== dest) send('first_guide_click', values);
    else if (isLocal && page === '/first-time/' && dest === page && ['#choose','#price','#reserve','#bring','#day','#questions'].includes(url.hash)) send('guide_section_click', { section_id:url.hash.slice(1) });
    else if (isLocal && ((dest === '/lessons/shogakusei/' && url.hash === '#club') || (dest === '/lessons/club/' && page !== dest))) send('club_interest_click', values);
    else if (isLocal && page !== dest && dest !== '/trial/' && lessonOf(dest)) send('lesson_select', values);
  });
  document.addEventListener('click', event => {
    const button = event.target.closest?.('[data-find-lesson]');
    if (button && ['oyako','shogakusei','oyatsu'].includes(button.dataset.findLesson)) send('lesson_finder_select', { lesson: button.dataset.findLesson });
  });
  // Fixed FAQ topic IDs only; never send answer text, photographs or personal inputs.
  const faqTopics = new Set(["first-visit", "trial-date", "lesson-styles", "beginner", "knife", "focus", "parent-observation", "sibling-companion", "booking", "latest", "fees", "membership-fees", "club", "cancel"]);
  document.addEventListener('click', event => {
    const summary = event.target.closest?.('summary');
    const detail = summary?.parentElement;
    if (detail?.matches('details[data-faq-id]') && !detail.open && faqTopics.has(detail.dataset.faqId)) {
      send('faq_open', { faq_topic: detail.dataset.faqId });
    }
    const link = event.target.closest?.('a[href]');
    if (!link) return;
    let url; try { url = new URL(link.href, location.href); } catch (_) { return; }
    if (url.origin === location.origin && url.pathname === '/faq/' && faqTopics.has(url.hash.slice(1))) {
      send('faq_link_click', { faq_topic: url.hash.slice(1) });
    }
  });
})();
