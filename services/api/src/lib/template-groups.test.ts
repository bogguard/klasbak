import { ACCESS_GROUPS } from '@klasbak/shared';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('the template creates a Cognito group for every access there is', () => {
  const template = readFileSync(
    new URL('../../../../infra/template.yaml', import.meta.url),
    'utf8',
  );
  const groups = [...template.matchAll(/GroupName: '?([\w:]+)'?/g)].map((match) => match[1]);
  expect(groups).toEqual(expect.arrayContaining([...ACCESS_GROUPS]));
});
