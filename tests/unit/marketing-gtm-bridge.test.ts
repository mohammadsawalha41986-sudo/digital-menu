import { describe, expect, it } from 'vitest';
import { runInNewContext } from 'node:vm';
import { AnalyticsScript } from '@/server/profile/analytics-script';

function harness({ consent = 'granted', active = 'gtm,metricool', publicId = 'NRMK01', withLayer = true } = {}) {
  const handlers: Record<string, (event: unknown) => void> = {};
  const dataLayer: unknown[] = [];
  const beacons: unknown[] = [];
  class TestElement {
    constructor(private attrs: Record<string, string>) {}
    closest() { return this; }
    getAttribute(name: string) { return this.attrs[name] ?? null; }
  }
  const marker = new TestElement({
    'data-public-id': publicId, 'data-consent-state': consent, 'data-trackers-active': active,
  });
  const document = {
    querySelector: () => marker,
    addEventListener: (name: string, handler: (event: unknown) => void) => { handlers[name] = handler; },
  };
  const script = AnalyticsScript({ publicId: 'NRMK01', branchKey: null, locale: 'ar' });
  runInNewContext(script.props.dangerouslySetInnerHTML.__html, {
    document, window: withLayer ? { dataLayer } : {}, Element: TestElement, Blob,
    navigator: { sendBeacon: (_url: string, body: unknown) => beacons.push(body) },
  });
  return {
    click: (event: string) => handlers.click!({ target: new TestElement({'data-event': event, 'data-download': 'private-target'}) }),
    dataLayer, beacons,
  };
}
describe('public GTM event bridge', () => {
  it('sends one allowed event without copying contact data, targets, or order values', () => {
    const h = harness();
    h.click('contact_whatsapp');
    expect(h.dataLayer).toEqual([{ event: 'noriva_contact_whatsapp', noriva_public_id: 'NRMK01' }]);
    expect(h.beacons).toHaveLength(1);
  });
  it.each(['pending', 'denied'])('does not send marketing events when consent is %s', consent => {
    const h = harness({ consent });
    h.click('contact_phone');
    expect(h.dataLayer).toEqual([]);
    expect(h.beacons).toHaveLength(1);
  });
  it('isolates restaurants and requires the active GTM provider and data layer', () => {
    for (const h of [harness({publicId:'OTHER1'}), harness({active:'metricool'}), harness({withLayer:false})]) {
      h.click('contact_maps');
      expect(h.dataLayer).toEqual([]);
      expect(h.beacons).toHaveLength(1);
    }
  });
  it('does not claim purchases or forward unexpected or inherited event names', () => {
    const h = harness();
    for (const event of ['purchase', 'toString', 'constructor', 'unexpected']) h.click(event);
    expect(h.dataLayer).toEqual([]);
    expect(h.beacons).toHaveLength(4);
  });
});
