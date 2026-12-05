import Ajv2020 from 'ajv/dist/2020';
import addFormats from 'ajv-formats';
import { expect, it } from 'vitest';
import schema from '../../../contracts/session-v1.schema.json';
import session from '../../../contracts/examples/session-draw.synthetic.json';

it('supports shared root JSON imports and the validator dependencies needed by B', () => {
  const ajv = new Ajv2020({ strict: false });
  addFormats(ajv);
  const validate = ajv.compile(schema);
  expect(validate(session)).toBe(true);
  expect(validate({ ...session, createdAt: 'not-a-date' })).toBe(false);
});
