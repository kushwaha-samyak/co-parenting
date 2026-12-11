// Use Swagger's resolved OpenAPI schemas and request-body action. The API still
// receives application/json; the browser never needs to edit or assemble JSON.
window.CommonGroundForms = function (system) {
  const React = system.React;
  const h = React.createElement;
  const plain = value => value?.toJS ? value.toJS() : value;
  const label = name => ({ body: 'Message', sourceText: 'Document text' }[name] || name.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, c => c.toUpperCase()));
  function resolve(schema, spec, seen = []) {
    if (!schema) return {};
    if (schema.$ref) {
      if (!schema.$ref.startsWith('#/') || seen.includes(schema.$ref)) return {};
      const target = schema.$ref.slice(2).split('/').reduce((node, key) => node?.[key.replace(/~1/g, '/').replace(/~0/g, '~')], spec);
      return resolve(target, spec, [...seen, schema.$ref]);
    }
    return { ...schema,
      properties: schema.properties && Object.fromEntries(Object.entries(schema.properties).filter(([, value]) => !value.readOnly).map(([key, value]) => [key, resolve(value, spec, seen)])),
      items: schema.items && resolve(schema.items, spec, seen)
    };
  }
  const entries = properties => Object.entries(properties || {}).sort(([a], [b]) => {
    const rank = { title: -3, subject: -3, name: -3, email: -3, body: -2, sourceText: -2 };
    return (rank[a] || 0) - (rank[b] || 0);
  });
  function seed(schema) {
    if (schema.default !== undefined) return schema.default;
    if (schema.type === 'object' || schema.properties) return Object.fromEntries(Object.entries(schema.properties || {}).flatMap(([name, field]) => {
      if (field.default !== undefined || (schema.required || []).includes(name)) {
        const value = seed(field);
        return value === undefined ? [] : [[name, value]];
      }
      return [];
    }));
    if (schema.type === 'array') return [];
    if (schema.type === 'boolean') return false;
    if (schema.type === 'string') return '';
    return undefined;
  }
  function Fields({ schema, enabled, value, defaultValue, onChange, errors }) {
    const id = React.useId();
    const initial = () => {
      if (value && value !== defaultValue) {
        try { const parsed = JSON.parse(value); if (parsed && !Array.isArray(parsed) && typeof parsed === 'object') return parsed; } catch { /* Reset to typed fields. */ }
      }
      return seed(schema) || {};
    };
    const [draft, setDraft] = React.useState(initial);
    const lastSent = React.useRef(value);
    React.useEffect(() => {
      if (!enabled) return;
      const serialized = JSON.stringify(draft);
      lastSent.current = serialized;
      onChange(serialized);
    }, [draft, enabled]);
    React.useEffect(() => {
      if (value !== lastSent.current) {
        lastSent.current = value;
        setDraft(initial());
      }
    }, [value]);
    const set = (path, next) => setDraft(previous => {
      const copy = JSON.parse(JSON.stringify(previous));
      let node = copy;
      for (const key of path.slice(0, -1)) node = node[key];
      if (next === undefined && !Array.isArray(node)) delete node[path.at(-1)];
      else node[path.at(-1)] = next;
      return copy;
    });
    function field(name, fieldSchema, current, path, required = false, depth = 0) {
      const title = label(name);
      const key = path.join('.');
      const inputId = `${id}-${key}`;
      if (depth > 8) return h('p', { key }, `${title}: nested schema is too deep to edit here.`);
      if (fieldSchema.type === 'object' || fieldSchema.properties) {
        const included = current !== undefined;
        return h('fieldset', { key, className: 'request-field-group' },
          h('legend', null, title),
          !required && h('label', null, h('input', { type: 'checkbox', name: `include-${key}`, checked: included, onChange: e => set(path, e.target.checked ? seed(fieldSchema) || {} : undefined) }), ` Include ${title.toLowerCase()}`),
          (required || included) && entries(fieldSchema.properties).map(([child, definition]) => field(child, definition, current?.[child], [...path, child], (fieldSchema.required || []).includes(child), depth + 1)));
      }
      if (fieldSchema.type === 'array') {
        const items = current || [];
        return h('fieldset', { key, className: 'request-field-group' }, h('legend', null, title),
          items.map((item, index) => h('div', { key: index },
            field(`${name} ${index + 1}`, fieldSchema.items || {}, item, [...path, index], true, depth + 1),
            h('button', { type: 'button', className: 'btn', 'aria-label': `Remove ${title} item ${index + 1}`, onClick: () => set(path, items.filter((_, i) => i !== index)) }, 'Remove'))),
          h('button', { type: 'button', className: 'btn', 'aria-label': `Add ${title} item`, onClick: () => set(path, [...items, seed(fieldSchema.items || {}) ?? '']) }, 'Add item'));
      }
      const common = { id: inputId, name: key, required, 'aria-describedby': fieldSchema.description ? `${inputId}-help` : undefined };
      let control;
      if (fieldSchema.type === 'boolean') {
        control = h('input', { ...common, required: false, type: 'checkbox', checked: current === true, onChange: e => set(path, e.target.checked) });
      } else if (fieldSchema.enum) {
        control = h('select', { ...common, value: current ?? '', onChange: e => set(path, e.target.value || (required ? '' : undefined)) },
          h('option', { value: '' }, 'Choose…'), fieldSchema.enum.filter(value => value !== '').map(value => h('option', { key: String(value), value }, String(value))));
      } else if (fieldSchema.type === 'integer' || fieldSchema.type === 'number') {
        control = h('input', { ...common, type: 'number', step: fieldSchema.type === 'integer' ? 1 : 'any', min: fieldSchema.minimum, max: fieldSchema.maximum, value: current ?? '', onChange: e => set(path, e.target.value === '' ? undefined : Number(e.target.value)) });
      } else {
        const multiline = ['body', 'sourceText', 'notes', 'reason', 'destination'].includes(name) || (fieldSchema.maxLength || 0) > 500;
        const type = fieldSchema.format === 'date' || /Date$/.test(name) || name === 'date' ? 'date' : name === 'time' ? 'time' : fieldSchema.format === 'email' || name === 'email' ? 'email' : 'text';
        control = h(multiline ? 'textarea' : 'input', { ...common, type: multiline ? undefined : type, rows: multiline ? 4 : undefined, minLength: fieldSchema.minLength, maxLength: fieldSchema.maxLength, value: current ?? '', onChange: e => set(path, e.target.value === '' && !required ? undefined : e.target.value) });
      }
      return h('div', { key, className: 'request-field' }, h('label', { htmlFor: inputId }, title, required && h('span', { className: 'request-field-required' }, ' (required)')), control,
        fieldSchema.description && h('p', { id: `${inputId}-help`, className: 'request-field-help' }, fieldSchema.description));
    }
    return h('fieldset', { disabled: !enabled, className: 'request-fields' },
      h('legend', null, 'Request fields'),
      h('p', { className: 'request-field-help' }, enabled ? 'Fill in the fields, then select Execute. The request body is built automatically.' : 'Select Try it out to fill in these fields.'),
      entries(schema.properties).map(([name, definition]) => field(name, definition, draft[name], [name], (schema.required || []).includes(name))),
      plain(errors)?.length > 0 && h('p', { role: 'alert' }, 'Check the required fields and try again.'));
  }
  return { wrapComponents: { RequestBody: (Original, swagger) => function RequestFields(props) {
    const body = plain(props.requestBody);
    const contentType = props.contentType || Object.keys(body?.content || {})[0];
    const schema = resolve(body?.content?.[contentType]?.schema, plain(swagger.specSelectors.specJson()));
    if (contentType !== 'application/json' || (!schema.properties && schema.type !== 'object')) return h(Original, props);
    const defaultValue = JSON.stringify(seed(schema) || {});
    // Swagger's generated examples contain placeholders, which must not become input.
    return h(Fields, { schema, enabled: props.isExecute, value: props.userHasEditedBody ? props.requestBodyValue : '', defaultValue,
      onChange: props.onChange, errors: props.requestBodyErrors });
  } } };
};
