import { describe, expect, it } from 'vitest';
import { signR2Url } from './r2';

const config = {
  endpoint: 'https://conta-de-teste.r2.cloudflarestorage.com',
  bucket: 'balde-de-teste',
  accessKeyId: 'chave-de-teste',
  secretAccessKey: 'segredo-de-teste',
};
const now = new Date('2026-12-21T12:00:00Z');

describe('signR2Url', () => {
  it('dá a assinatura do exemplo oficial da AWS', () => {
    // docs.aws.amazon.com/AmazonS3/latest/API/sigv4-query-string-auth.html
    const url = signR2Url(
      {
        endpoint: 'https://examplebucket.s3.amazonaws.com',
        bucket: '',
        region: 'us-east-1',
        accessKeyId: 'AKIAIOSFODNN7EXAMPLE',
        secretAccessKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
      },
      { method: 'GET', key: 'test.txt', expiresIn: 86400 },
      new Date('2013-05-24T00:00:00Z'),
    );
    expect(new URL(url).searchParams.get('X-Amz-Signature')).toBe(
      'aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404',
    );
  });

  it('assina o arquivo do bucket com a região do R2', () => {
    const url = new URL(
      signR2Url(config, { method: 'GET', key: 'campanhas/a/b.mp4', expiresIn: 600 }, now),
    );
    expect(url.pathname).toBe('/balde-de-teste/campanhas/a/b.mp4');
    expect(url.searchParams.get('X-Amz-Credential')).toBe(
      'chave-de-teste/20261221/auto/s3/aws4_request',
    );
    expect(url.searchParams.get('X-Amz-Date')).toBe('20261221T120000Z');
    expect(url.searchParams.get('X-Amz-Signature')).toMatch(/^[0-9a-f]{64}$/);
  });

  it('assina tipo e tamanho no envio, e não mostra o segredo', () => {
    const sign = (size: string) =>
      signR2Url(
        config,
        {
          method: 'PUT',
          key: 'a.mp4',
          expiresIn: 600,
          headers: { 'content-type': 'video/mp4', 'content-length': size },
        },
        now,
      );
    expect(new URL(sign('10')).searchParams.get('X-Amz-SignedHeaders')).toBe(
      'content-length;content-type;host',
    );
    expect(sign('10')).not.toBe(sign('11'));
    expect(sign('10')).not.toContain(config.secretAccessKey);
  });
});
