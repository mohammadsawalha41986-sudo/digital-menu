import { describe, expect, it } from 'vitest';
import {
  ASAD_METRICOOL_DEFAULTS,
  MARKETING_PROVIDERS,
  ACTIVE_MARKETING_PROVIDERS,
  isActiveMarketingProvider,
  MARKETING_PROVIDER_META,
  validateMarketingIdentifier,
  validateOfficialScriptUrl,
} from '@/lib/marketing-integrations';

describe('Marketing Integrations validation & security allowlists', () => {
  it('supports all 10 required marketing & tracking providers', () => {
    expect(MARKETING_PROVIDERS).toEqual([
      'metricool',
      'ga4',
      'gtm',
      'google_ads',
      'gsc',
      'meta_pixel',
      'tiktok_pixel',
      'snapchat_pixel',
      'clarity',
      'whatsapp_business',
    ]);
    for (const provider of MARKETING_PROVIDERS) {
      expect(MARKETING_PROVIDER_META[provider]).toBeDefined();
    }
  });

  it('retires Metricool without dropping historical provider metadata', () => {
    expect(ACTIVE_MARKETING_PROVIDERS).not.toContain('metricool');
    expect(isActiveMarketingProvider('metricool')).toBe(false);
    expect(isActiveMarketingProvider('ga4')).toBe(true);
    expect(isActiveMarketingProvider('unknown')).toBe(false);
  });

  it('validates Asad Alhamra Albukhari official Metricool defaults', () => {
    expect(ASAD_METRICOOL_DEFAULTS.brandId).toBe('8966832');
    expect(ASAD_METRICOOL_DEFAULTS.trackingHash).toBe('6be60e01c37b4473e7937042a3031a2c');
    expect(ASAD_METRICOOL_DEFAULTS.scriptUrl).toBe('https://tracker.metricool.com/resources/be.js');

    const res = validateMarketingIdentifier(
      'metricool',
      ASAD_METRICOOL_DEFAULTS.trackingHash,
      ASAD_METRICOOL_DEFAULTS.brandId,
    );
    expect(res.ok).toBe(true);
    expect(validateOfficialScriptUrl('metricool', ASAD_METRICOOL_DEFAULTS.scriptUrl)).toBe(
      'https://tracker.metricool.com/resources/be.js',
    );
  });

  it('blocks XSS payloads, script breakouts, and non-official script origins', () => {
    expect(validateMarketingIdentifier('metricool', '6be60e01"><script>alert(1)</script>').ok).toBe(false);
    expect(validateMarketingIdentifier('ga4', 'G-1234567890;alert(1)').ok).toBe(false);
    expect(validateMarketingIdentifier('meta_pixel', 'javascript:alert(1)').ok).toBe(false);
    expect(() => validateOfficialScriptUrl('metricool', 'https://evil.example/be.js')).toThrow();
    expect(() => validateOfficialScriptUrl('metricool', 'http://tracker.metricool.com/resources/be.js')).toThrow();
  });

  it('accepts valid identifiers for GA4, GTM, Google Ads, Meta, TikTok, Snapchat, Clarity, GSC, and WhatsApp', () => {
    expect(validateMarketingIdentifier('ga4', 'G-ABC1234567').ok).toBe(true);
    expect(validateMarketingIdentifier('gtm', 'GTM-ABCD123').ok).toBe(true);
    expect(validateMarketingIdentifier('google_ads', 'AW-123456789', null, 'AbCdEf123').ok).toBe(true);
    expect(validateMarketingIdentifier('gsc', 'google_verification_token_1234567890').ok).toBe(true);
    expect(validateMarketingIdentifier('meta_pixel', '123456789012345').ok).toBe(true);
    expect(validateMarketingIdentifier('tiktok_pixel', 'C1234567890ABCDEF').ok).toBe(true);
    expect(validateMarketingIdentifier('snapchat_pixel', '12345678-1234-1234-1234-1234567890ab').ok).toBe(true);
    expect(validateMarketingIdentifier('clarity', 'abc123def4').ok).toBe(true);
    expect(validateMarketingIdentifier('whatsapp_business', '+966500001122', '104928374650', '109283746501').ok).toBe(true);
  });
});
