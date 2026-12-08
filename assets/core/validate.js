// A tiny, dependency-free schema validator. Used for request bodies AND for every AI output:
// nothing from a model or a browser reaches the database without passing a schema here.




const ok =    (value   )            => ({ ok: true, value });
const fail =    (path        , msg        )            => ({ ok: false, errors: [`${path || 'value'}: ${msg}`] });

export function str(opts                                                                   = {})                 {
  const { min = 0, max = 200, pattern, trim = true } = opts;
  return {
    parse(input, path = '') {
      if (typeof input !== 'string') return fail(path, 'must be text');
      // Strip control characters except newline/tab, then trim.
      let v = input.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
      if (trim) v = v.trim();
      if (v.length < min) return fail(path, min === 1 ? 'is required' : `must be at least ${min} characters`);
      if (v.length > max) return fail(path, `must be at most ${max} characters`);
      if (pattern && !pattern.test(v)) return fail(path, 'has an invalid format');
      return ok(v);
    },
  };
}

export function int(opts                                 = {})                 {
  const { min = Number.MIN_SAFE_INTEGER, max = Number.MAX_SAFE_INTEGER } = opts;
  return {
    parse(input, path = '') {
      const n = typeof input === 'string' && /^-?\d+$/.test(input.trim()) ? Number(input.trim()) : input;
      if (typeof n !== 'number' || !Number.isSafeInteger(n)) return fail(path, 'must be a whole number');
      if (n < min || n > max) return fail(path, `must be between ${min} and ${max}`);
      return ok(n);
    },
  };
}

export function bool()                  {
  return {
    parse(input, path = '') {
      if (typeof input === 'boolean') return ok(input);
      if (input === 'true' || input === 'on' || input === '1') return ok(true);
      if (input === 'false' || input === 'off' || input === '0' || input === undefined || input === '') return ok(false);
      return fail(path, 'must be true or false');
    },
  };
}

export function enumOf                  (values              )            {
  return {
    parse(input, path = '') {
      return typeof input === 'string' && (values                     ).includes(input) ? ok(input     ) : fail(path, `must be one of ${values.join(', ')}`);
    },
  };
}

export function nullable   (inner           )                   {
  return { parse: (input, path = '') => (input === null || input === undefined || input === '' ? ok(null) : inner.parse(input, path)) };
}

export function withDefault   (inner           , fallback   )            {
  return { parse: (input, path = '') => (input === undefined || input === null || input === '' ? ok(fallback) : inner.parse(input, path)) };
}

export function arr   (inner           , opts                                 = {})              {
  const { min = 0, max = 200 } = opts;
  return {
    parse(input, path = '') {
      if (!Array.isArray(input)) return fail(path, 'must be a list');
      if (input.length < min || input.length > max) return fail(path, `must have ${min}–${max} entries`);
      const out      = [];
      const errors           = [];
      input.forEach((v, i) => {
        const r = inner.parse(v, `${path}[${i}]`);
        if (r.ok) out.push(r.value);
        else errors.push(...r.errors);
      });
      return errors.length ? { ok: false, errors } : ok(out);
    },
  };
}




/** Object schema. Unknown keys are dropped (never stored), missing keys fail unless the field allows it. */
export function obj                 (shape   )                   {
  return {
    parse(input, path = '') {
      if (!input || typeof input !== 'object' || Array.isArray(input)) return fail(path, 'must be an object');
      const src = input                           ;
      const out                          = {};
      const errors           = [];
      for (const [key, schema] of Object.entries(shape)) {
        const r = schema.parse(src[key], path ? `${path}.${key}` : key);
        if (r.ok) out[key] = r.value;
        else errors.push(...r.errors);
      }
      return errors.length ? { ok: false, errors } : ok(out            );
    },
  };
}
